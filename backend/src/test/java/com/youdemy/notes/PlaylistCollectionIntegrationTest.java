package com.youdemy.notes;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.notes.entity.NoteCollectionEntity;
import com.youdemy.notes.repository.NoteCollectionRepository;
import com.youdemy.user.repository.UserRepository;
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
class PlaylistCollectionIntegrationTest {

    private static final String PLAYLIST_ID = "PLautocollections123456";
    private static final String PLAYLIST_URL = "https://www.youtube.com/playlist?list=" + PLAYLIST_ID;
    private static final String DOC = "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Playlist collection note\"}]}]}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private NoteCollectionRepository collectionRepository;

    @Autowired
    private UserRepository userRepository;

    @MockBean
    private YouTubeApiClient youTubeApiClient;

    @BeforeEach
    void stubYouTube() {
        stubPlaylistTitle("Java Course");
    }

    private void stubPlaylistTitle(String title) {
        when(youTubeApiClient.fetchPlaylistInfo(PLAYLIST_ID)).thenReturn(new YouTubePlaylistInfo(
                PLAYLIST_ID, title, "Course description", "https://img/thumb.jpg", "Code Academy"));
        when(youTubeApiClient.fetchPlaylistVideos(PLAYLIST_ID)).thenReturn(List.of(
                new YouTubeVideoItem("autovid01", "Intro", "First video", "https://img/1.jpg", 0)));
        when(youTubeApiClient.fetchDurations(anyList())).thenReturn(Map.of("autovid01", "PT5M"));
    }

    @Test
    void importCreatesOneStableRootCollectionPerUserAndReimportReusesIt() throws Exception {
        String aliceEmail = "alice-auto-collections@example.com";
        String bobEmail = "bob-auto-collections@example.com";
        String alice = register(aliceEmail);
        String bob = register(bobEmail);

        JsonNode firstImport = request(post("/api/playlists/import")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201);
        String playlistId = firstImport.path("data").path("playlist").path("id").asText();

        JsonNode aliceCollections = request(get("/api/note-collections")
                .header("Authorization", bearer(alice)), 200).path("data");
        assertThat(aliceCollections).hasSize(1);
        JsonNode auto = aliceCollections.get(0);
        assertThat(auto.path("name").asText()).isEqualTo("Java Course");
        assertThat(auto.path("parentId").isNull()).isTrue();

        UUID aliceUserId = userRepository.findByEmailIgnoreCase(aliceEmail).orElseThrow().getId();
        NoteCollectionEntity linked = collectionRepository.findByUserIdAndPlaylistId(aliceUserId, UUID.fromString(playlistId))
                .orElseThrow();
        assertThat(linked.getId().toString()).isEqualTo(auto.path("id").asText());
        assertThat(linked.isNameCustomized()).isFalse();

        JsonNode secondImport = request(post("/api/playlists/import")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201);
        assertThat(secondImport.path("data").path("alreadyImported").asBoolean()).isTrue();
        JsonNode afterReimport = request(get("/api/note-collections")
                .header("Authorization", bearer(alice)), 200).path("data");
        assertThat(afterReimport).hasSize(1);
        assertThat(afterReimport.get(0).path("id").asText()).isEqualTo(auto.path("id").asText());

        request(post("/api/playlists/import")
                .header("Authorization", bearer(bob))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201);
        UUID bobUserId = userRepository.findByEmailIgnoreCase(bobEmail).orElseThrow().getId();
        NoteCollectionEntity bobLinked = collectionRepository.findByUserIdAndPlaylistId(bobUserId, UUID.fromString(playlistId))
                .orElseThrow();
        assertThat(bobLinked.getId()).isNotEqualTo(linked.getId());
        assertThat(bobLinked.getName()).isEqualTo("Java Course");
    }

    @Test
    void playlistNotesAutoAssignWhileStandaloneAndManualChoicesStayIntact() throws Exception {
        String aliceEmail = "alice-auto-notes@example.com";
        String alice = register(aliceEmail);
        String manual = createCollection(alice, "My notes", null);
        String playlistId = importPlaylist(alice);
        String auto = autoCollection(aliceEmail, playlistId);

        JsonNode sectionNote = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Section note", "content", DOC))), 201)
                .path("data");
        assertThat(sectionNote.path("collectionId").asText()).isEqualTo(auto);

        JsonNode scopedNote = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Scoped note", "content", DOC,
                        "sourceType", "PLAYLIST", "playlistId", playlistId))), 201)
                .path("data");
        assertThat(scopedNote.path("collectionId").asText()).isEqualTo(auto);

        JsonNode standalone = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Standalone", "content", DOC, "sourceType", "STANDALONE"))), 201)
                .path("data");
        assertThat(standalone.path("collectionId").isNull()).isTrue();

        JsonNode explicit = request(post("/api/notes")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "title", "Explicit", "content", DOC,
                        "sourceType", "PLAYLIST", "playlistId", playlistId, "collectionId", manual))), 201)
                .path("data");
        assertThat(explicit.path("collectionId").asText()).isEqualTo(manual);

        assertThat(notesIn(alice, auto).path("data").path("totalElements").asInt()).isEqualTo(2);
        assertThat(notesIn(alice, manual).path("data").path("totalElements").asInt()).isEqualTo(1);
        assertThat(unorganized(alice).path("data").path("totalElements").asInt()).isEqualTo(1);

        String sectionNoteId = sectionNote.path("id").asText();
        request(patch("/api/notes/{id}/collection", sectionNoteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"), 200);
        assertThat(unorganized(alice).path("data").path("totalElements").asInt()).isEqualTo(2);
        request(patch("/api/notes/{id}/collection", sectionNoteId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("collectionId", manual))), 200);
        assertThat(notesIn(alice, manual).path("data").path("totalElements").asInt()).isEqualTo(2);
    }

    @Test
    void resyncSyncsAutoCollectionNameUnlessTheUserCustomizedIt() throws Exception {
        String aliceEmail = "alice-auto-resync@example.com";
        String alice = register(aliceEmail);
        String bob = register("bob-auto-resync@example.com");
        String playlistId = importPlaylist(alice);
        importPlaylist(bob);
        String aliceAuto = autoCollection(aliceEmail, playlistId);
        String bobAuto = autoCollection("bob-auto-resync@example.com", playlistId);

        String noteId = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Synced", "content", DOC))), 201)
                .path("data").path("id").asText();

        stubPlaylistTitle("Java Course Updated");
        request(post("/api/playlists/{id}/resync", playlistId)
                .header("Authorization", bearer(alice)), 200);
        assertThat(collection(request(get("/api/note-collections").header("Authorization", bearer(alice)), 200), aliceAuto)
                .path("name").asText()).isEqualTo("Java Course Updated");
        assertThat(request(get("/api/notes/{id}", noteId).header("Authorization", bearer(alice)), 200)
                .path("data").path("collectionId").asText()).isEqualTo(aliceAuto);

        request(put("/api/note-collections/{id}", aliceAuto)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("name", "My Java Notes"))), 200);
        UUID aliceUserId = userRepository.findByEmailIgnoreCase(aliceEmail).orElseThrow().getId();
        assertThat(collectionRepository.findByIdAndUserId(UUID.fromString(aliceAuto), aliceUserId)
                .orElseThrow().isNameCustomized()).isTrue();

        stubPlaylistTitle("Java Course v3");
        request(post("/api/playlists/{id}/resync", playlistId)
                .header("Authorization", bearer(alice)), 200);
        request(post("/api/playlists/{id}/resync", playlistId)
                .header("Authorization", bearer(bob)), 200);

        assertThat(collection(request(get("/api/note-collections").header("Authorization", bearer(alice)), 200), aliceAuto)
                .path("name").asText()).isEqualTo("My Java Notes");
        assertThat(collection(request(get("/api/note-collections").header("Authorization", bearer(bob)), 200), bobAuto)
                .path("name").asText()).isEqualTo("Java Course v3");
    }

    @Test
    void removingAPlaylistPreservesAutoCollectionNestedCollectionsAndNotes() throws Exception {
        String aliceEmail = "alice-auto-remove@example.com";
        String alice = register(aliceEmail);
        String playlistId = importPlaylist(alice);
        String auto = autoCollection(aliceEmail, playlistId);
        String child = createCollection(alice, "Child", auto);
        String grandchild = createCollection(alice, "Grandchild", child);

        JsonNode created = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Keep me", "content", DOC))), 201)
                .path("data");
        String noteId = created.path("id").asText();
        assertThat(created.path("collectionId").asText()).isEqualTo(auto);

        request(delete("/api/playlists/{id}/remove", playlistId)
                .header("Authorization", bearer(alice)), 200);

        JsonNode tree = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200).path("data");
        assertThat(tree).hasSize(3);
        assertThat(collection(tree, auto).path("parentId").isNull()).isTrue();
        assertThat(collection(tree, child).path("parentId").asText()).isEqualTo(auto);
        assertThat(collection(tree, grandchild).path("parentId").asText()).isEqualTo(child);

        JsonNode surviving = request(get("/api/notes/{id}", noteId)
                .header("Authorization", bearer(alice)), 200).path("data");
        assertThat(surviving.path("title").asText()).isEqualTo("Keep me");
        assertThat(surviving.path("content").asText()).isEqualTo(DOC);
        assertThat(surviving.path("createdAt").asText()).isEqualTo(created.path("createdAt").asText());
        assertThat(surviving.path("updatedAt").isNull()).isFalse();
        assertThat(surviving.path("collectionId").asText()).isEqualTo(auto);
        assertThat(notesIn(alice, auto).path("data").path("totalElements").asInt()).isEqualTo(1);

        // Re-importing the same playlist reuses the original stable collection id.
        request(post("/api/playlists/import")
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201);
        assertThat(collection(request(get("/api/note-collections")
                .header("Authorization", bearer(alice)), 200), auto).path("name").asText()).isEqualTo("Java Course");
        assertThat(request(get("/api/note-collections")
                .header("Authorization", bearer(alice)), 200).path("data")).hasSize(3);
    }

    @Test
    void nestedCollectionsWorkInsideAutoCollectionsAndCyclesAreStillRejected() throws Exception {
        String aliceEmail = "alice-auto-nested@example.com";
        String alice = register(aliceEmail);
        String playlistId = importPlaylist(alice);
        String auto = autoCollection(aliceEmail, playlistId);
        String child = createCollection(alice, "Child", auto);
        String grandchild = createCollection(alice, "Grandchild", child);

        request(patch("/api/note-collections/{id}/parent", auto)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("parentId", grandchild))), 400);

        request(patch("/api/note-collections/{id}/parent", child)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"), 200);
        JsonNode tree = request(get("/api/note-collections").header("Authorization", bearer(alice)), 200).path("data");
        assertThat(collection(tree, child).path("parentId").isNull()).isTrue();
        assertThat(collection(tree, grandchild).path("parentId").asText()).isEqualTo(child);
    }

    @Test
    void autoCollectionUsesAnUniqueNameWhenARootCollectionAlreadyHasThePlaylistTitle() throws Exception {
        String aliceEmail = "alice-auto-collision@example.com";
        String alice = register(aliceEmail);
        String manual = createCollection(alice, "Java Course", null);
        String playlistId = importPlaylist(alice);
        String auto = autoCollection(aliceEmail, playlistId);
        assertThat(auto).isNotEqualTo(manual);
        assertThat(collection(request(get("/api/note-collections")
                .header("Authorization", bearer(alice)), 200), auto)
                .path("name").asText()).isEqualTo("Java Course (2)");

        JsonNode note = request(post("/api/playlists/{id}/notes", playlistId)
                .header("Authorization", bearer(alice))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("title", "Collided", "content", DOC))), 201)
                .path("data");
        assertThat(note.path("collectionId").asText()).isEqualTo(auto);
    }

    private String autoCollection(String email, String playlistId) {
        UUID userId = userRepository.findByEmailIgnoreCase(email).orElseThrow().getId();
        return collectionRepository.findByUserIdAndPlaylistId(userId, UUID.fromString(playlistId))
                .orElseThrow(() -> new AssertionError("No auto collection found for playlist " + playlistId))
                .getId().toString();
    }

    private String importPlaylist(String token) throws Exception {
        return request(post("/api/playlists/import")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("url", PLAYLIST_URL))), 201)
                .path("data").path("playlist").path("id").asText();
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
        JsonNode items = response.has("data") ? response.path("data") : response;
        for (JsonNode collection : items) {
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
