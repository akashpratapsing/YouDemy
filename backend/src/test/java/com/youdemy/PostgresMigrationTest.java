package com.youdemy;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Runs Flyway against a real PostgreSQL when Docker is available; otherwise skipped. */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
class PostgresMigrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("youdemy_test")
            .withUsername("youdemy")
            .withPassword("youdemy");

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("app.jwt.secret", () -> "test-secret-key-for-youdemy-tests-that-is-long-enough-123456");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void flywayCreatesAllRequiredTables() {
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.tables
                where table_schema = 'public'
                  and table_name in ('users', 'playlists', 'videos', 'user_playlists',
                                     'user_video_progress', 'notes', 'note_collections', 'whiteboards')
                """, Integer.class);
        assertThat(count).isEqualTo(8);

        Integer collectionColumns = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public' and table_name = 'note_collections'
                  and column_name in ('id', 'user_id', 'parent_id', 'name', 'playlist_id',
                                      'name_customized', 'created_at', 'updated_at')
                """, Integer.class);
        assertThat(collectionColumns).isEqualTo(8);

        Integer noteCollectionColumns = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public' and table_name = 'notes' and column_name = 'collection_id'
                """, Integer.class);
        assertThat(noteCollectionColumns).isEqualTo(1);

        Integer whiteboardColumns = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public' and table_name = 'whiteboards'
                  and column_name in ('id', 'user_id', 'title', 'document_data', 'thumbnail_url',
                                      'is_favorite', 'version', 'created_at', 'updated_at')
                """, Integer.class);
        assertThat(whiteboardColumns).isEqualTo(9);

        String documentDataType = jdbcTemplate.queryForObject("""
                select data_type from information_schema.columns
                where table_schema = 'public' and table_name = 'whiteboards' and column_name = 'document_data'
                """, String.class);
        assertThat(documentDataType).isEqualTo("jsonb");

        Integer learningColumns = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public' and table_name = 'whiteboards'
                  and column_name in ('playlist_id', 'video_id', 'note_id', 'collection_id')
                """, Integer.class);
        assertThat(learningColumns).isZero();
    }

    @Test
    void collectionCyclesAreRejectedAndDeletingACollectionPreservesNotes() {
        UUID userId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();
        UUID childId = UUID.randomUUID();
        UUID noteId = UUID.randomUUID();

        jdbcTemplate.update("""
                insert into users (id, email, password_hash, created_at, updated_at)
                values (?, ?, 'hash', now(), now())
                """, userId, "collections-" + userId + "@example.com");
        jdbcTemplate.update("""
                insert into note_collections (id, user_id, parent_id, name, created_at, updated_at)
                values (?, ?, null, 'Parent', now(), now())
                """, parentId, userId);
        jdbcTemplate.update("""
                insert into note_collections (id, user_id, parent_id, name, created_at, updated_at)
                values (?, ?, ?, 'Child', now(), now())
                """, childId, userId, parentId);
        jdbcTemplate.update("""
                insert into notes (id, user_id, title, content, source_type, content_format, collection_id, created_at, updated_at)
                values (?, ?, 'Collection note', '', 'STANDALONE', 'HTML', ?, now(), now())
                """, noteId, userId, parentId);

        assertThatThrownBy(() -> jdbcTemplate.update("""
                update note_collections set parent_id = ? where id = ?
                """, childId, parentId))
                .isInstanceOf(DataAccessException.class);

        jdbcTemplate.update("delete from note_collections where id = ?", parentId);

        Integer survivingNotes = jdbcTemplate.queryForObject(
                "select count(*) from notes where id = ?", Integer.class, noteId);
        assertThat(survivingNotes).isEqualTo(1);

        UUID noteCollection = jdbcTemplate.queryForObject(
                "select collection_id from notes where id = ?", UUID.class, noteId);
        assertThat(noteCollection).isNull();

        UUID childParent = jdbcTemplate.queryForObject(
                "select parent_id from note_collections where id = ?", UUID.class, childId);
        assertThat(childParent).isNull();
    }

    @Test
    void aPlaylistCannotHaveTwoAutoCollectionsForTheSameUser() {
        UUID userId = UUID.randomUUID();
        UUID playlistId = UUID.randomUUID();
        UUID autoId = UUID.randomUUID();

        jdbcTemplate.update("""
                insert into users (id, email, password_hash, created_at, updated_at)
                values (?, ?, 'hash', now(), now())
                """, userId, "auto-unique-" + userId + "@example.com");
        jdbcTemplate.update("""
                insert into playlists (id, youtube_playlist_id, title, total_videos, created_at)
                values (?, ?, 'Java Course', 0, now())
                """, playlistId, "PLauto" + playlistId);
        jdbcTemplate.update("""
                insert into note_collections (id, user_id, parent_id, playlist_id, name, name_customized, created_at, updated_at)
                values (?, ?, null, ?, 'Java Course', false, now(), now())
                """, autoId, userId, playlistId);

        assertThatThrownBy(() -> jdbcTemplate.update("""
                insert into note_collections (id, user_id, parent_id, playlist_id, name, name_customized, created_at, updated_at)
                values (?, ?, null, ?, 'Java Course (2)', false, now(), now())
                """, UUID.randomUUID(), userId, playlistId))
                .isInstanceOf(DataAccessException.class);

        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from note_collections where user_id = ? and playlist_id = ?",
                Integer.class, userId, playlistId);
        assertThat(count).isEqualTo(1);
    }
}
