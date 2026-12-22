package com.youdemy;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the V7 backfill against real PostgreSQL by starting at V6, inserting
 * pre-V7 library data, then applying V7. Skipped when Docker is unavailable.
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
class V7BackfillMigrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("youdemy_backfill_test")
            .withUsername("youdemy")
            .withPassword("youdemy");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "none");
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("spring.flyway.target", () -> "6");
        registry.add("app.jwt.secret", () -> "test-secret-key-for-youdemy-tests-that-is-long-enough-123456");
    }

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void backfillsOneCollectionPerPlaylistAndAssociatesUnorganizedPlaylistNotes() {
        UUID alice = UUID.randomUUID();
        UUID bob = UUID.randomUUID();
        UUID spring = UUID.randomUUID();
        UUID java = UUID.randomUUID();
        UUID springVideo = UUID.randomUUID();
        UUID javaVideo = UUID.randomUUID();
        UUID manualJava = UUID.randomUUID();
        UUID videoNote = UUID.randomUUID();
        UUID playlistNote = UUID.randomUUID();
        UUID organizedNote = UUID.randomUUID();
        UUID standaloneNote = UUID.randomUUID();
        UUID videoLinkedNote = UUID.randomUUID();
        UUID bobNote = UUID.randomUUID();
        Instant createdAt = Instant.parse("2025-01-10T10:00:00Z");
        Instant updatedAt = Instant.parse("2025-01-11T12:30:00Z");
        String content = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Preserved\"}]}]}";

        insertUsers(alice, bob);
        insertPlaylists(spring, "Spring Boot Full Course 2026", java, "Java Course");
        insertVideos(springVideo, spring, "springvid01", javaVideo, java, "javavid01");
        insertUserPlaylist(alice, spring);
        insertUserPlaylist(alice, java);
        insertUserPlaylist(bob, spring);
        jdbcTemplate.update("""
                insert into note_collections (id, user_id, parent_id, name, created_at, updated_at)
                values (?, ?, null, 'Java Course', ?, ?)
                """, manualJava, alice, Timestamp.from(createdAt), Timestamp.from(updatedAt));

        insertNote(videoNote, alice, springVideo, spring, "VIDEO", "Spring video note", 0, null);
        insertNote(playlistNote, alice, null, spring, "PLAYLIST", "Spring playlist note", 1, null);
        insertNote(organizedNote, alice, null, java, "PLAYLIST", "Already organized", 0, manualJava);
        insertNote(standaloneNote, alice, null, null, "STANDALONE", "Standalone", null, null);
        insertNote(videoLinkedNote, alice, javaVideo, null, "VIDEO", "Java video note", 2, null);
        insertNote(bobNote, bob, springVideo, spring, "VIDEO", "Bob spring note", 0, null);

        // Spring's Flyway bean targets V6; a fresh instance applies the remaining V7 migration.
        Flyway.configure().dataSource(dataSource).locations("classpath:db/migration").load().migrate();

        Integer aliceCollections = jdbcTemplate.queryForObject(
                "select count(*) from note_collections where user_id = ?", Integer.class, alice);
        assertThat(aliceCollections).isEqualTo(3);
        Integer bobCollections = jdbcTemplate.queryForObject(
                "select count(*) from note_collections where user_id = ?", Integer.class, bob);
        assertThat(bobCollections).isEqualTo(1);

        UUID aliceSpringCollection = autoCollection(alice, spring);
        UUID aliceJavaCollection = autoCollection(alice, java);
        UUID bobSpringCollection = autoCollection(bob, spring);

        assertThat(collectionName(aliceSpringCollection)).isEqualTo("Spring Boot Full Course 2026");
        assertThat(collectionName(aliceJavaCollection)).isEqualTo("Java Course (2)");
        assertThat(collectionName(bobSpringCollection)).isEqualTo("Spring Boot Full Course 2026");
        assertThat(jdbcTemplate.queryForObject(
                "select parent_id from note_collections where id = ?", UUID.class, aliceSpringCollection)).isNull();
        assertThat(jdbcTemplate.queryForObject(
                "select name_customized from note_collections where id = ?", Boolean.class, aliceSpringCollection)).isFalse();

        assertThat(noteCollection(videoNote)).isEqualTo(aliceSpringCollection);
        assertThat(noteCollection(playlistNote)).isEqualTo(aliceSpringCollection);
        assertThat(noteCollection(videoLinkedNote)).isEqualTo(aliceJavaCollection);
        assertThat(noteCollection(bobNote)).isEqualTo(bobSpringCollection);
        assertThat(noteCollection(organizedNote)).isEqualTo(manualJava);
        assertThat(noteCollection(standaloneNote)).isNull();

        // Note content, IDs, timestamps, positions and source links are untouched.
        assertThat(jdbcTemplate.queryForObject("select title from notes where id = ?", String.class, videoNote))
                .isEqualTo("Spring video note");
        assertThat(jdbcTemplate.queryForObject("select content from notes where id = ?", String.class, videoNote))
                .isEqualTo(content);
        assertThat(jdbcTemplate.queryForObject("select created_at from notes where id = ?", Timestamp.class, videoNote))
                .isEqualTo(Timestamp.from(createdAt));
        assertThat(jdbcTemplate.queryForObject("select updated_at from notes where id = ?", Timestamp.class, videoNote))
                .isEqualTo(Timestamp.from(updatedAt));
        assertThat(jdbcTemplate.queryForObject("select position from notes where id = ?", Integer.class, videoNote))
                .isEqualTo(0);
        assertThat(jdbcTemplate.queryForObject("select source_playlist_id from notes where id = ?", UUID.class, videoNote))
                .isEqualTo(spring);
        assertThat(jdbcTemplate.queryForObject("select video_id from notes where id = ?", UUID.class, videoNote))
                .isEqualTo(springVideo);

        // Re-running Flyway is a no-op and does not create duplicate collections.
        Flyway.configure().dataSource(dataSource).locations("classpath:db/migration").load().migrate();
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from note_collections where user_id = ?", Integer.class, alice)).isEqualTo(3);
    }

    private void insertUsers(UUID alice, UUID bob) {
        jdbcTemplate.update("insert into users (id, email, password_hash) values (?, ?, 'hash')",
                alice, "backfill-alice-" + alice + "@example.com");
        jdbcTemplate.update("insert into users (id, email, password_hash) values (?, ?, 'hash')",
                bob, "backfill-bob-" + bob + "@example.com");
    }

    private void insertPlaylists(UUID spring, String springTitle, UUID java, String javaTitle) {
        jdbcTemplate.update("insert into playlists (id, youtube_playlist_id, title, total_videos) values (?, ?, ?, 1)",
                spring, "PLbackfill-spring-" + spring, springTitle);
        jdbcTemplate.update("insert into playlists (id, youtube_playlist_id, title, total_videos) values (?, ?, ?, 1)",
                java, "PLbackfill-java-" + java, javaTitle);
    }

    private void insertVideos(UUID springVideo, UUID spring, String springYoutubeId,
                              UUID javaVideo, UUID java, String javaYoutubeId) {
        jdbcTemplate.update("""
                insert into videos (id, playlist_id, youtube_video_id, title, position)
                values (?, ?, ?, ?, 0)
                """, springVideo, spring, springYoutubeId, "Spring intro");
        jdbcTemplate.update("""
                insert into videos (id, playlist_id, youtube_video_id, title, position)
                values (?, ?, ?, ?, 0)
                """, javaVideo, java, javaYoutubeId, "Java intro");
    }

    private void insertUserPlaylist(UUID userId, UUID playlistId) {
        jdbcTemplate.update("""
                insert into user_playlists (id, user_id, playlist_id)
                values (?, ?, ?)
                """, UUID.randomUUID(), userId, playlistId);
    }

    private void insertNote(UUID id, UUID userId, UUID videoId, UUID sourcePlaylistId, String sourceType,
                            String title, Integer position, UUID collectionId) {
        jdbcTemplate.update("""
                insert into notes (id, user_id, video_id, source_playlist_id, source_type, title,
                                   content, content_format, position, collection_id, created_at, updated_at)
                values (?, ?, ?, ?, ?, ?, ?, 'JSON', ?, ?, ?, ?)
                """, id, userId, videoId, sourcePlaylistId, sourceType, title,
                "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Preserved\"}]}]}",
                position, collectionId, Timestamp.from(Instant.parse("2025-01-10T10:00:00Z")),
                Timestamp.from(Instant.parse("2025-01-11T12:30:00Z")));
    }

    private UUID autoCollection(UUID userId, UUID playlistId) {
        return jdbcTemplate.queryForObject("""
                select id from note_collections where user_id = ? and playlist_id = ?
                """, UUID.class, userId, playlistId);
    }

    private String collectionName(UUID collectionId) {
        return jdbcTemplate.queryForObject("select name from note_collections where id = ?", String.class, collectionId);
    }

    private UUID noteCollection(UUID noteId) {
        return jdbcTemplate.queryForObject("select collection_id from notes where id = ?", UUID.class, noteId);
    }
}
