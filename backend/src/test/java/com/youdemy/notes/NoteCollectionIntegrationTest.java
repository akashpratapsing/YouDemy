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
class NoteCollectionIntegrationTest {

    private static final String PLAYLIST_ID = "PLcollections123456";
    private static final String PLAYLIST_URL = "https://www.youtube.com/playlist?list=" + PLAYLIST_ID;
    private static final String DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Collection note\"}]}]}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private YouTubeApiClient youTubeApiClient;

    @BeforeEach
    void stubYouTube() {
        when(youTubeApiClient.fetchPlaylistInfo(PLAYLIST_ID)).thenReturn(new YouTubePlaylistInfo(
                PLAYLIST_ID, "Java Course", "Course for collections", "https://img/thumb.jpg", "Code Academy"));
        when(youTubeApiClient.fetchPlaylistVideos(PLAYLIST_ID)).thenReturn(List.of(
                new YouTubeVideoItem("collectionvid01", "Intro", "First video", "https://img/1.jpg", 0)));
        when(youTubeApiClient.fetchDurations(anyList())).thenReturn(Map.of("collectionvid01", "PT5M"));
    }

    @Test
    void collectionsCanBeCreatedNestedRenamedAndMoved() throws Exception {
        String alice = register("alice-collections@example.com");

        String java = createCollection(alice, "JAVA", null);
        String core = createCollection(alice, "Core Java", java);
        String advanced = createCollection(alice, "Advanced Java", java);
        String threads = createCollection(alice, "Multithreading", advanced);

        JsonNode tree = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(tree.path("data")).hasSize(4);
        assertThat(collection(tree, java).path("parentId").isNull()).isTrue();
        assertThat(collection(tree, core).path("parentId").asText()).isEqualTo(java);
        assertThat(collection(tree, threads).path("parentId").asText()).isEqualTo(advanced);

        request(put("/api/note-collections/{id}", java)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Java"))), 200);
        assertThat(collection(request(get("/api/note-collections").header("Authorization", bearer(alice)), 200), java)
                .path("name").asText()).isEqualTo("Java");

        request(patch("/api/note-collections/{id}/parent", core)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("parentId", advanced))), 200);
        JsonNode moved = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(collection(moved, core).path("parentId").asText()).isEqualTo(advanced);

        request(patch("/api/note-collections/{id}/parent", core)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"), 200);
        JsonNode rooted = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(collection(rooted, core).path("parentId").isNull()).isTrue();
    }

    @Test
    void circularSelfAndForeignMovesAreRejected() throws Exception {
        String alice = register("alice-collection-moves@example.com");
        String bob = register("bob-collection-moves@example.com");

        String root = createCollection(alice, "Root", null);
        String child = createCollection(alice, "Child", root);
        String grandchild = createCollection(alice, "Grandchild", child);
        String bobCollection = createCollection(bob, "Bob root", null);

        request(patch("/api/note-collections/{id}/parent", root)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("parentId", root))), 400);

        request(patch("/api/note-collections/{id}/parent", root)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("parentId", grandchild))), 400);

        request(post("/api/note-collections")
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Foreign child", "parentId", root))), 404);

        request(patch("/api/note-collections/{id}/parent", bobCollection)
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("parentId", root))), 404);

        request(put("/api/note-collections/{id}", root)
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "Hacked"))), 404);

        JsonNode bobList = request(get("/api/note-collections").header("Authorization", bearer(bob)), 200);
        assertThat(bobList.path("data")).hasSize(1);
        assertThat(bobList.path("data").get(0).path("name").asText()).isEqualTo("Bob root");
    }

    @Test
    void notesCanBeAssignedMovedUnassignedAndSurviveCollectionDeletion() throws Exception {
        String alice = register("alice-collection-notes@example.com");
        String first = createCollection(alice, "First", null);
        String second = createCollection(alice, "Second", null);

        JsonNode created = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Organized", "content", DOC, "sourceType", "STANDALONE", "collectionId", first))), 201);
        String noteId = created.path("data").path("id").asText();
        assertThat(created.path("data").path("collectionId").asText()).isEqualTo(first);

        assertThat(notesIn(alice, first).path("data").path("totalElements").asInt()).isEqualTo(1);
        assertThat(unorganized(alice).path("data").path("totalElements").asInt()).isZero();

        request(patch("/api/notes/{id}/collection", noteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("collectionId", second))), 200);
        assertThat(notesIn(alice, first).path("data").path("totalElements").asInt()).isZero();
        assertThat(notesIn(alice, second).path("data").path("totalElements").asInt()).isEqualTo(1);

        request(patch("/api/notes/{id}/collection", noteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"), 200);
        assertThat(unorganized(alice).path("data").path("totalElements").asInt()).isEqualTo(1);

        request(patch("/api/notes/{id}/collection", noteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("collectionId", first))), 200);
        request(delete("/api/note-collections/{id}", first).header("Authorization", bearer(alice)), 200);

        JsonNode surviving = request(get("/api/notes/{id}", noteId).header("Authorization", bearer(alice)), 200);
        assertThat(surviving.path("data").path("title").asText()).isEqualTo("Organized");
        assertThat(surviving.path("data").path("content").asText()).isEqualTo(DOC);
        assertThat(surviving.path("data").path("collectionId").isNull()).isTrue();
        assertThat(unorganized(alice).path("data").path("content").get(0).path("id").asText()).isEqualTo(noteId);
    }

    @Test
    void deletingAParentPromotesChildrenButKeepsTheirNotes() throws Exception {
        String alice = register("alice-collection-delete@example.com");
        String parent = createCollection(alice, "Parent", null);
        String child = createCollection(alice, "Child", parent);

        String noteId = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Child note", "content", DOC, "sourceType", "STANDALONE", "collectionId", child))), 201)
                .path("data").path("id").asText();

        request(delete("/api/note-collections/{id}", parent).header("Authorization", bearer(alice)), 200);

        JsonNode remaining = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(remaining.path("data")).hasSize(1);
        assertThat(collection(remaining, child).path("parentId").isNull()).isTrue();
        assertThat(notesIn(alice, child).path("data").path("totalElements").asInt()).isEqualTo(1);
        assertThat(request(get("/api/notes/{id}", noteId).header("Authorization", bearer(alice)), 200)
                .path("data").path("id").asText()).isEqualTo(noteId);
    }

    @Test
    void deletingAParentWithAReparentNameConflictIsRejectedWithoutLosingData() throws Exception {
        String alice = register("alice-collection-delete-conflict@example.com");
        String parent = createCollection(alice, "Parent", null);
        createCollection(alice, "Duplicate", null);
        createCollection(alice, "Duplicate", parent);

        request(delete("/api/note-collections/{id}", parent).header("Authorization", bearer(alice)), 409);

        JsonNode remaining = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(remaining.path("data")).hasSize(3);
        assertThat(collection(remaining, parent).path("name").asText()).isEqualTo("Parent");
    }

    @Test
    void playlistAssociationAndCountsSurviveCollectionAssignment() throws Exception {
        String alice = register("alice-collection-playlist@example.com");
        String collection = createCollection(alice, "Spring", null);
        String playlistId = request(post("/api/playlists/import")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201)
                .path("data").path("playlist").path("id").asText();

        JsonNode created = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Playlist note", "content", DOC,
                        "sourceType", "PLAYLIST", "playlistId", playlistId, "collectionId", collection))), 201);
        String noteId = created.path("data").path("id").asText();
        assertThat(created.path("data").path("source").path("playlistId").asText()).isEqualTo(playlistId);
        assertThat(created.path("data").path("collectionId").asText()).isEqualTo(collection);

        JsonNode groups = request(get("/api/notes/groups").header("Authorization", bearer(alice)), 200);
        assertThat(groups.path("data")).hasSize(1);
        assertThat(groups.path("data").get(0).path("notes").get(0).path("id").asText()).isEqualTo(noteId);

        JsonNode tree = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200);
        assertThat(collection(tree, collection).path("noteCount").asInt()).isEqualTo(1);
        assertThat(collection(tree, collection).path("totalNoteCount").asInt()).isEqualTo(1);
    }

    private String createCollection(String token, String name, String parentId) throws Exception {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("name", name);
        if (parentId != null) body.put("parentId", parentId);
        return request(post("/api/note-collections")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)), 201)
                .path("data").path("id").asText();
    }

    private JsonNode notesIn(String token, String collectionId) throws Exception {
        return request(get("/api/note-collections/{id}/notes", collectionId)
                .header("Authorization", bearer(token)), 200);
    }

    private JsonNode unorganized(String token) throws Exception {
        return request(get("/api/note-collections/unorganized/notes")
                .header("Authorization", bearer(token)), 200);
    }

    private JsonNode collection(JsonNode response, String id) {
        for (JsonNode collection : response.path("data")) {
            if (id.equals(collection.path("id").asText())) return collection;
        }
        throw new AssertionError("No collection found with id " + id);
    }

    private String register(String email) throws Exception {
        return request(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "password123"))), 201)
                .path("data").path("token").asText();
    }

    private JsonNode request(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
                             int expectedStatus) throws Exception {
        MvcResult result = mockMvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
