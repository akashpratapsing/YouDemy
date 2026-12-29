package com.youdemy.whiteboard;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class WhiteboardIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mockMvc.perform(get("/api/whiteboards"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createListSearchGetUpdatePatchDuplicateAndDeleteWhiteboard() throws Exception {
        String token = registerAndGetToken("wb-owner@example.com");

        MvcResult createResult = mockMvc.perform(post("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.title").value("Untitled Whiteboard"))
                .andExpect(jsonPath("$.data.version").value(0))
                .andExpect(jsonPath("$.data.documentData.schemaVersion").value(1))
                .andReturn();

        JsonNode created = readData(createResult);
        String id = created.get("id").asText();

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "System Design",
                                "expectedVersion", 0,
                                "documentData", Map.of(
                                        "schemaVersion", 1,
                                        "elements", java.util.List.of(Map.of("id", "el-1", "type", "rectangle")),
                                        "appState", Map.of("gridSize", 20),
                                        "files", Map.of()
                                )
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("System Design"))
                .andExpect(jsonPath("$.data.version").value(1))
                .andExpect(jsonPath("$.data.documentData.elements[0].id").value("el-1"));

        mockMvc.perform(patch("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Architecture Board",
                                "isFavorite", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Architecture Board"))
                .andExpect(jsonPath("$.data.isFavorite").value(true));

        mockMvc.perform(get("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .param("q", "arch")
                        .param("sort", "title_asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id));

        MvcResult dupResult = mockMvc.perform(post("/api/whiteboards/" + id + "/duplicate")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title").value("Architecture Board (Copy)"))
                .andExpect(jsonPath("$.data.documentData.elements[0].id").value("el-1"))
                .andReturn();
        String dupId = readData(dupResult).get("id").asText();
        assertThat(dupId).isNotEqualTo(id);

        mockMvc.perform(delete("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/whiteboards/" + dupId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Architecture Board (Copy)"));
    }

    @Test
    void staleVersionUpdateReturnsConflict() throws Exception {
        String token = registerAndGetToken("wb-conflict@example.com");
        MvcResult createResult = mockMvc.perform(post("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Flowchart"))))
                .andExpect(status().isCreated())
                .andReturn();
        String id = readData(createResult).get("id").asText();

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Flowchart v2",
                                "expectedVersion", 0
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(1));

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Stale write",
                                "expectedVersion", 0
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    void rejectsMalformedAndOversizedDocuments() throws Exception {
        String token = registerAndGetToken("wb-docs@example.com");
        MvcResult createResult = mockMvc.perform(post("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn();
        String id = readData(createResult).get("id").asText();

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "expectedVersion", 0,
                                "documentData", Map.of("schemaVersion", 1, "elements", "not-a-list")
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "expectedVersion", 0,
                                "documentData", Map.of("schemaVersion", 0, "elements", java.util.List.of())
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        String largeValue = "x".repeat(1024 * 1024);
        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "expectedVersion", 0,
                                "documentData", Map.of("schemaVersion", 1, "elements", java.util.List.of(
                                        largeValue, largeValue, largeValue, largeValue, largeValue, largeValue
                                ))
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        mockMvc.perform(get("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.version").value(0))
                .andExpect(jsonPath("$.data.documentData.elements.length()").value(0));
    }

    @Test
    void crossUserAccessReturnsNotFound() throws Exception {
        String ownerToken = registerAndGetToken("wb-user-a@example.com");
        String otherToken = registerAndGetToken("wb-user-b@example.com");

        MvcResult createResult = mockMvc.perform(post("/api/whiteboards")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Private Board"))))
                .andExpect(status().isCreated())
                .andReturn();
        String id = readData(createResult).get("id").asText();

        mockMvc.perform(get("/api/whiteboards/" + id).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Hijack"))))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "Hijack"))))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/whiteboards/" + id + "/duplicate").header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/whiteboards/" + id).header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/whiteboards").header("Authorization", "Bearer " + otherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));
    }

    @Test
    void searchEscapesLikeWildcardsAndLongTitlesAreTruncated() throws Exception {
        String token = registerAndGetToken("wb-search-escape@example.com");
        MvcResult createResult = mockMvc.perform(post("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "100% Complete_plan"))))
                .andExpect(status().isCreated())
                .andReturn();
        String id = readData(createResult).get("id").asText();

        mockMvc.perform(get("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .param("q", "100%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].id").value(id));

        mockMvc.perform(get("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .param("q", "100X"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(get("/api/whiteboards")
                        .header("Authorization", "Bearer " + token)
                        .param("q", "_plan"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        mockMvc.perform(put("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "A".repeat(300),
                                "expectedVersion", 0
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        mockMvc.perform(get("/api/whiteboards/" + id)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("100% Complete_plan"));
    }

    private String registerAndGetToken(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "StrongPass123!",
                                "displayName", "Tester"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return readData(result).get("token").asText();
    }

    private JsonNode readData(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("data");
    }
}
