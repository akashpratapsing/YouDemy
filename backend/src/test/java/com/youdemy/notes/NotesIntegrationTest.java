package com.youdemy.notes;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.notes.service.NoteService;
import com.youdemy.user.repository.UserRepository;
import com.youdemy.video.repository.VideoRepository;
import com.youdemy.youtube.YouTubeApiClient;
import com.youdemy.youtube.dto.YouTubePlaylistInfo;
import com.youdemy.youtube.dto.YouTubeVideoItem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class NotesIntegrationTest {

    private static final String PLAYLIST_ID = "PLnotes1234567890";
    private static final String URL = "https://www.youtube.com/playlist?list=" + PLAYLIST_ID;
    private static final String SECOND_PLAYLIST_ID = "PLnotes0987654321";
    private static final String SECOND_URL = "https://www.youtube.com/playlist?list=" + SECOND_PLAYLIST_ID;
    private static final String DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Standalone idea\"}]}]}";
    private static final String EDITED_DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Edited note\"}]}]}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private NoteService noteService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private VideoRepository videoRepository;

    @MockBean
    private YouTubeApiClient youTubeApiClient;

    @BeforeEach
    void stubYouTube() {
        when(youTubeApiClient.fetchPlaylistInfo(PLAYLIST_ID)).thenReturn(new YouTubePlaylistInfo(
                PLAYLIST_ID, "Notes playlist", "Playlist for notes", "https://img/thumb.jpg", "Code Academy"));
        when(youTubeApiClient.fetchPlaylistVideos(PLAYLIST_ID)).thenReturn(List.of(
                new YouTubeVideoItem("notevid0001", "Intro", "First video", "https://img/1.jpg", 0)));
        when(youTubeApiClient.fetchDurations(anyList())).thenReturn(Map.of("notevid0001", "PT5M"));
    }

    @Test
    void standaloneNotesCanBeCreatedSearchedUpdatedAndDeleted() throws Exception {
        String alice = register("alice-standalone-notes@example.com");

        JsonNode created = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Ideas", "content", DOC, "sourceType", "STANDALONE"))), 201);
        String noteId = created.path("data").path("id").asText();
        long version = created.path("data").path("version").asLong();
        assertThat(created.path("data").path("contentFormat").asText()).isEqualTo("JSON");
        assertThat(created.path("data").path("source").path("type").asText()).isEqualTo("STANDALONE");

        JsonNode listed = request(get("/api/notes?filter=standalone&q=idea&sort=title_asc")
                .header("Authorization", bearer(alice)), 200);
        assertThat(listed.path("data").path("content")).hasSize(1);
        assertThat(listed.path("data").path("content").get(0).path("id").asText()).isEqualTo(noteId);
        assertThat(listed.path("data").path("content").get(0).path("preview").asText()).contains("Standalone idea");

        request(put("/api/notes/{id}", noteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Stale", "content", DOC, "version", version - 1))), 409);

        JsonNode updated = request(put("/api/notes/{id}", noteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Updated ideas", "content", DOC, "version", version))), 200);
        assertThat(updated.path("data").path("version").asLong()).isGreaterThan(version);

        JsonNode detached = request(patch("/api/notes/{id}/source", noteId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(detached.path("data").path("source").path("type").asText()).isEqualTo("STANDALONE");

        request(delete("/api/notes/{id}", noteId).header("Authorization", bearer(alice)), 200);
        request(get("/api/notes/{id}", noteId).header("Authorization", bearer(alice)), 404);
    }

    @Test
    void videoNotesAreSharedBetweenDedicatedAndVideoApis() throws Exception {
        String alice = register("alice-video-notes@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        String videoId = getJson(get("/api/playlists/{id}/videos", playlistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();

        JsonNode created = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Video note", "content", DOC, "sourceType", "VIDEO", "videoId", videoId))), 201);
        String noteId = created.path("data").path("id").asText();
        assertThat(created.path("data").path("source").path("videoId").asText()).isEqualTo(videoId);
        assertThat(created.path("data").path("source").path("playlistTitle").asText()).isEqualTo("Notes playlist");

        JsonNode legacy = request(get("/api/videos/{id}/notes", videoId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(legacy.path("data").path("id").asText()).isEqualTo(noteId);
        assertThat(legacy.path("data").path("content").asText()).isEqualTo(DOC);

        JsonNode legacyUpdated = request(put("/api/videos/{id}/notes", videoId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "content", DOC, "version", created.path("data").path("version").asLong()))), 200);
        assertThat(legacyUpdated.path("data").path("id").asText()).isEqualTo(noteId);

        JsonNode videoFilter = request(get("/api/notes?filter=video")
                .header("Authorization", bearer(alice)), 200);
        assertThat(videoFilter.path("data").path("content")).hasSize(1);
        assertThat(videoFilter.path("data").path("content").get(0).path("id").asText()).isEqualTo(noteId);
    }

    @Test
    void duplicateVideoNoteCreationReturnsConflict() throws Exception {
        String alice = register("alice-duplicate-video-note@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        String videoId = getJson(get("/api/playlists/{id}/videos", playlistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();

        String first = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "First video note", "content", DOC,
                        "sourceType", "VIDEO", "videoId", videoId))), 201)
                .path("data").path("id").asText();

        JsonNode conflict = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Duplicate video note", "content", DOC,
                        "sourceType", "VIDEO", "videoId", videoId))), 409);
        assertThat(conflict.path("code").asText()).isEqualTo("CONFLICT");
        assertThat(conflict.path("message").asText()).isEqualTo("A note for this video already exists.");

        assertThat(request(get("/api/notes").header("Authorization", bearer(alice)), 200)
                .path("data").path("totalElements").asLong()).isEqualTo(1);
        JsonNode stale = request(put("/api/notes/{id}", first)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("content", EDITED_DOC, "version", -1))), 409);
        assertThat(stale.path("message").asText()).isEqualTo("This note was changed elsewhere. Refresh and try again.");
        assertThat(request(get("/api/notes/{id}", first).header("Authorization", bearer(alice)), 200)
                .path("data").path("content").asText()).isEqualTo(DOC);
    }

    @Test
    void playlistAndVideoNotesAppearInPlaylistAndGlobalDashboards() throws Exception {
        String alice = register("alice-playlist-notes@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        String videoId = getJson(get("/api/playlists/{id}/videos", playlistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();

        JsonNode playlistNote = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Playlist ideas", "content", DOC))), 201);
        JsonNode videoNote = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Video ideas", "content", DOC, "sourceType", "VIDEO", "videoId", videoId))), 201);
        assertThat(playlistNote.path("data").path("source").path("type").asText()).isEqualTo("PLAYLIST");
        assertThat(videoNote.path("data").path("source").path("playlistId").asText()).isEqualTo(playlistId);

        JsonNode playlistNotes = request(get("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(playlistNotes.path("data").path("content")).hasSize(2);
        JsonNode listedPlaylistNote = noteWithSourceType(playlistNotes, "PLAYLIST");
        JsonNode listedVideoNote = noteWithSourceType(playlistNotes, "VIDEO");
        assertThat(listedPlaylistNote.path("source").path("videoId").isNull()).isTrue();
        assertThat(listedVideoNote.path("source").path("playlistId").asText()).isEqualTo(playlistId);

        JsonNode globalNotes = request(get("/api/notes").header("Authorization", bearer(alice)), 200);
        assertThat(globalNotes.path("data").path("totalElements").asLong()).isEqualTo(2);
        assertThat(request(get("/api/notes?filter=playlist").header("Authorization", bearer(alice)), 200)
                .path("data").path("totalElements").asLong()).isEqualTo(1);
        assertThat(request(get("/api/notes?filter=video").header("Authorization", bearer(alice)), 200)
                .path("data").path("totalElements").asLong()).isEqualTo(1);

        String playlistNoteId = listedPlaylistNote.path("id").asText();
        String videoNoteId = listedVideoNote.path("id").asText();
        request(put("/api/notes/{id}", playlistNoteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Playlist ideas revised",
                        "content", DOC,
                        "version", listedPlaylistNote.path("version").asLong()))), 200);
        request(put("/api/videos/{id}/notes", videoId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "content", EDITED_DOC,
                        "version", listedVideoNote.path("version").asLong()))), 200);

        JsonNode afterEdits = request(get("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(noteWithSourceType(afterEdits, "PLAYLIST").path("title").asText()).isEqualTo("Playlist ideas revised");
        assertThat(request(get("/api/notes/{id}", videoNoteId).header("Authorization", bearer(alice)), 200)
                .path("data").path("content").asText()).isEqualTo(EDITED_DOC);

        request(delete("/api/notes/{id}", playlistNoteId).header("Authorization", bearer(alice)), 200);
        JsonNode afterDelete = request(get("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(afterDelete.path("data").path("content")).hasSize(1);
        assertThat(noteWithSourceType(afterDelete, "VIDEO").path("id").asText()).isEqualTo(videoNoteId);
    }

    @Test
    void deletingVideoThenPlaylistPreservesNotesAndHistory() throws Exception {
        String email = "alice-preserve-notes@example.com";
        String alice = register(email);
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        String videoId = getJson(get("/api/playlists/{id}/videos", playlistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();
        UUID userId = userRepository.findByEmailIgnoreCase(email).orElseThrow().getId();

        JsonNode playlistNote = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Playlist ideas", "content", DOC))), 201);
        request(put("/api/videos/{id}/notes", videoId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("content", DOC, "version", 0))), 200);

        noteService.detachNotesForVideo(userId, UUID.fromString(videoId));
        videoRepository.delete(videoRepository.findById(UUID.fromString(videoId)).orElseThrow());
        videoRepository.flush();

        JsonNode afterVideoDeletion = request(get("/api/notes?filter=playlist")
                .header("Authorization", bearer(alice)), 200);
        assertThat(afterVideoDeletion.path("data").path("totalElements").asLong()).isEqualTo(2);
        JsonNode promoted = noteWithSourceType(afterVideoDeletion, "PLAYLIST");
        assertThat(promoted.path("source").path("playlistId").asText()).isEqualTo(playlistId);
        assertThat(promoted.path("source").path("videoId").isNull()).isTrue();
        assertThat(promoted.path("source").path("videoTitle").asText()).isEqualTo("Intro");
        assertThat(promoted.path("preview").asText()).contains("Standalone idea");

        request(delete("/api/playlists/{id}/remove", playlistId).header("Authorization", bearer(alice)), 200);

        JsonNode surviving = request(get("/api/notes?filter=standalone")
                .header("Authorization", bearer(alice)), 200);
        assertThat(surviving.path("data").path("totalElements").asLong()).isEqualTo(2);
        for (JsonNode note : surviving.path("data").path("content")) {
            assertThat(note.path("source").path("type").asText()).isEqualTo("STANDALONE");
            assertThat(note.path("source").path("detached").asBoolean()).isTrue();
            assertThat(note.path("source").path("playlistTitle").asText()).isEqualTo("Notes playlist");
            assertThat(note.path("source").path("playlistId").isNull()).isTrue();
            assertThat(note.path("source").path("videoId").isNull()).isTrue();
        }
        JsonNode survivingVideoNote = noteWithTitle(surviving, "Intro");
        assertThat(survivingVideoNote.path("source").path("videoTitle").asText()).isEqualTo("Intro");
        JsonNode survivingPlaylistNote = noteWithTitle(surviving, "Playlist ideas");
        assertThat(survivingPlaylistNote.path("id").asText()).isEqualTo(playlistNote.path("data").path("id").asText());
    }

    @Test
    void playlistNotesCanBeReorderedAndOrderPersists() throws Exception {
        String alice = register("alice-reorder-notes@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();

        String n1 = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "First", "content", DOC))), 201)
                .path("data").path("id").asText();
        String n2 = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Second", "content", DOC))), 201)
                .path("data").path("id").asText();
        String n3 = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Third", "content", DOC))), 201)
                .path("data").path("id").asText();

        JsonNode listed = request(get("/api/playlists/{id}/notes?sort=position_asc", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(listed.path("data").path("content").get(0).path("id").asText()).isEqualTo(n1);
        assertThat(listed.path("data").path("content").get(1).path("id").asText()).isEqualTo(n2);
        assertThat(listed.path("data").path("content").get(2).path("id").asText()).isEqualTo(n3);

        request(put("/api/playlists/{id}/notes/reorder", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("items", List.of(
                        Map.of("noteId", n3, "position", 0),
                        Map.of("noteId", n1, "position", 1),
                        Map.of("noteId", n2, "position", 2)
                )))), 200);

        JsonNode reordered = request(get("/api/playlists/{id}/notes?sort=position_asc", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(reordered.path("data").path("content").get(0).path("id").asText()).isEqualTo(n3);
        assertThat(reordered.path("data").path("content").get(1).path("id").asText()).isEqualTo(n1);
        assertThat(reordered.path("data").path("content").get(2).path("id").asText()).isEqualTo(n2);

        request(delete("/api/notes/{id}", n1).header("Authorization", bearer(alice)), 200);
        JsonNode afterDelete = request(get("/api/playlists/{id}/notes?sort=position_asc", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(afterDelete.path("data").path("content")).hasSize(2);
        assertThat(afterDelete.path("data").path("content").get(0).path("id").asText()).isEqualTo(n3);
        assertThat(afterDelete.path("data").path("content").get(1).path("id").asText()).isEqualTo(n2);
        assertThat(afterDelete.path("data").path("content").get(0).path("position").asInt()).isEqualTo(0);
        assertThat(afterDelete.path("data").path("content").get(1).path("position").asInt()).isEqualTo(1);
    }
    @Test
    void globalNotesAreGroupedByPlaylistWithStandaloneNotesSeparate() throws Exception {
        String alice = register("alice-grouped-notes@example.com");
        String javaPlaylistId = importPlaylist(alice).path("playlist").path("id").asText();
        when(youTubeApiClient.fetchPlaylistInfo(SECOND_PLAYLIST_ID)).thenReturn(new YouTubePlaylistInfo(
                SECOND_PLAYLIST_ID, "Spring Boot Course", "Playlist for grouping", "https://img/spring.jpg", "Code Academy"));
        when(youTubeApiClient.fetchPlaylistVideos(SECOND_PLAYLIST_ID)).thenReturn(List.of(
                new YouTubeVideoItem("springvid0001", "Beans", "DI video", "https://img/2.jpg", 0)));
        when(youTubeApiClient.fetchDurations(anyList())).thenReturn(Map.of("springvid0001", "PT5M"));
        String springPlaylistId = importPlaylist(alice, SECOND_URL).path("playlist").path("id").asText();
        String springVideoId = getJson(get("/api/playlists/{id}/videos", springPlaylistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();

        request(post("/api/playlists/{id}/notes", javaPlaylistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Java Fundamentals", "content", DOC))), 201);
        request(post("/api/playlists/{id}/notes", javaPlaylistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "OOP Concepts", "content", DOC))), 201);
        request(post("/api/playlists/{id}/notes", springPlaylistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Dependency Injection", "content", DOC))), 201);
        request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Spring Security", "content", DOC, "sourceType", "VIDEO", "videoId", springVideoId))), 201);
        request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Project Ideas", "content", DOC, "sourceType", "STANDALONE"))), 201);

        JsonNode groups = request(get("/api/notes/groups").header("Authorization", bearer(alice)), 200);
        assertThat(groups.path("data")).hasSize(3);

        JsonNode javaGroup = groupWithTitle(groups, "Notes playlist");
        assertThat(javaGroup.path("playlistId").asText()).isEqualTo(javaPlaylistId);
        assertThat(javaGroup.path("standalone").asBoolean()).isFalse();
        assertThat(javaGroup.path("noteCount").asInt()).isEqualTo(2);
        assertThat(javaGroup.path("notes").get(0).path("title").asText()).isEqualTo("Java Fundamentals");
        assertThat(javaGroup.path("notes").get(1).path("title").asText()).isEqualTo("OOP Concepts");
        assertThat(javaGroup.path("notes").get(0).path("position").asInt()).isEqualTo(0);
        assertThat(javaGroup.path("notes").get(1).path("position").asInt()).isEqualTo(1);

        JsonNode springGroup = groupWithTitle(groups, "Spring Boot Course");
        assertThat(springGroup.path("playlistId").asText()).isEqualTo(springPlaylistId);
        assertThat(springGroup.path("standalone").asBoolean()).isFalse();
        assertThat(springGroup.path("noteCount").asInt()).isEqualTo(2);
        assertThat(groupNoteTitles(springGroup)).containsExactlyInAnyOrder("Dependency Injection", "Spring Security");
        for (JsonNode note : springGroup.path("notes")) {
            assertThat(note.path("source").path("playlistId").asText()).isEqualTo(springPlaylistId);
        }

        JsonNode standaloneGroup = groupWithTitle(groups, "Standalone Notes");
        assertThat(standaloneGroup.path("playlistId").isNull()).isTrue();
        assertThat(standaloneGroup.path("standalone").asBoolean()).isTrue();
        assertThat(standaloneGroup.path("noteCount").asInt()).isEqualTo(1);
        assertThat(standaloneGroup.path("notes").get(0).path("title").asText()).isEqualTo("Project Ideas");
        assertThat(standaloneGroup.path("notes").get(0).path("source").path("playlistId").isNull()).isTrue();
    }

    @Test
    void usersCannotAccessAnotherUsersPlaylistNotes() throws Exception {
        String alice = register("alice-playlist-idor@example.com");
        String bob = register("bob-playlist-idor@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        JsonNode created = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Private playlist note", "content", DOC))), 201);
        String noteId = created.path("data").path("id").asText();

        request(get("/api/playlists/{id}/notes", playlistId).header("Authorization", bearer(bob)), 404);
        request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Hacked", "content", DOC))), 404);
        request(get("/api/notes/{id}", noteId).header("Authorization", bearer(bob)), 404);
        request(put("/api/notes/{id}", noteId)
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Hacked", "content", DOC, "version", 0))), 404);
        request(delete("/api/notes/{id}", noteId).header("Authorization", bearer(bob)), 404);
        assertThat(request(get("/api/notes").header("Authorization", bearer(bob)), 200)
                .path("data").path("totalElements").asLong()).isZero();
    }

    @Test
    void removingPlaylistDetachesNotesWithoutDeletingThem() throws Exception {
        String alice = register("alice-remove-playlist-notes@example.com");
        String playlistId = importPlaylist(alice).path("playlist").path("id").asText();
        String videoId = getJson(get("/api/playlists/{id}/videos", playlistId)
                .header("Authorization", bearer(alice)))
                .path("data").path("content").get(0).path("id").asText();

        JsonNode created = request(put("/api/videos/{id}/notes", videoId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("content", DOC, "version", 0))), 200);
        String noteId = created.path("data").path("id").asText();

        request(delete("/api/playlists/{id}/remove", playlistId)
                .header("Authorization", bearer(alice)), 200);

        JsonNode surviving = request(get("/api/notes/{id}", noteId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(surviving.path("data").path("content").asText()).isEqualTo(DOC);
        assertThat(surviving.path("data").path("source").path("type").asText()).isEqualTo("STANDALONE");
        assertThat(surviving.path("data").path("source").path("videoId").isNull()).isTrue();
        assertThat(surviving.path("data").path("source").path("detached").asBoolean()).isTrue();
    }

    @Test
    void notesAreIsolatedBetweenUsers() throws Exception {
        String alice = register("alice-isolated-notes@example.com");
        String bob = register("bob-isolated-notes@example.com");

        JsonNode created = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Private", "content", DOC, "sourceType", "STANDALONE"))), 201);
        String noteId = created.path("data").path("id").asText();

        request(get("/api/notes/{id}", noteId).header("Authorization", bearer(bob)), 404);
        request(put("/api/notes/{id}", noteId)
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Hacked", "version", 0))), 404);
        request(delete("/api/notes/{id}", noteId).header("Authorization", bearer(bob)), 404);
        request(patch("/api/notes/{id}/source", noteId).header("Authorization", bearer(bob)), 404);

        JsonNode bobList = request(get("/api/notes").header("Authorization", bearer(bob)), 200);
        assertThat(bobList.path("data").path("totalElements").asLong()).isZero();
    }

    private JsonNode noteWithSourceType(JsonNode page, String sourceType) {
        for (JsonNode note : page.path("data").path("content")) {
            if (sourceType.equals(note.path("source").path("type").asText())) return note;
        }
        throw new AssertionError("No note found with source type " + sourceType);
    }

    private JsonNode noteWithTitle(JsonNode page, String title) {
        for (JsonNode note : page.path("data").path("content")) {
            if (title.equals(note.path("title").asText())) return note;
        }
        throw new AssertionError("No note found with title " + title);
    }

    private JsonNode groupWithTitle(JsonNode response, String title) {
        for (JsonNode group : response.path("data")) {
            if (title.equals(group.path("playlistTitle").asText())) return group;
        }
        throw new AssertionError("No note group found with title " + title);
    }

    private java.util.Set<String> groupNoteTitles(JsonNode group) {
        java.util.Set<String> titles = new java.util.HashSet<>();
        for (JsonNode note : group.path("notes")) {
            titles.add(note.path("title").asText());
        }
        return titles;
    }

    private String register(String email) throws Exception {
        JsonNode result = request(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))), 201);
        return result.path("data").path("token").asText();
    }

    private JsonNode importPlaylist(String token) throws Exception {
        return importPlaylist(token, URL);
    }

    private JsonNode importPlaylist(String token, String url) throws Exception {
        return request(post("/api/playlists/import")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", url))), 201)
                .path("data");
    }

    private JsonNode getJson(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request) throws Exception {
        return objectMapper.readTree(mockMvc.perform(request).andReturn().getResponse().getContentAsString());
    }

    private JsonNode request(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request, int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
