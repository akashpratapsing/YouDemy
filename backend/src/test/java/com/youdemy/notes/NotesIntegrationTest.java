package com.youdemy.notes;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
    private static final String DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Standalone idea\"}]}]}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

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

    private String register(String email) throws Exception {
        JsonNode result = request(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))), 201);
        return result.path("data").path("token").asText();
    }

    private JsonNode importPlaylist(String token) throws Exception {
        return request(post("/api/playlists/import")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", URL))), 201)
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
