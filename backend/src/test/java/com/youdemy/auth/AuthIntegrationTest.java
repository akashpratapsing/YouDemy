package com.youdemy.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.youdemy.auth.entity.RefreshTokenEntity;
import com.youdemy.auth.repository.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthIntegrationTest {

    private static final String ALLOWED_ORIGIN = "http://localhost:5173";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @BeforeEach
    void cleanTokens() {
        refreshTokenRepository.deleteAll();
    }

    @Test
    void registerLoginRefreshLogoutAndMeWorkWithJwt() throws Exception {
        MvcResult registration = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "Alice@Example.com",
                                "password", "supersecret"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.user.email").value("alice@example.com"))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(header().string("Set-Cookie", containsString("youdemy_refresh=")))
                .andExpect(header().string("Set-Cookie", containsString("HttpOnly")))
                .andReturn();

        String token = objectMapper.readTree(registration.getResponse().getContentAsString())
                .path("data").path("token").asText();
        assertThat(token.split("\\.")).hasSize(3);
        String refreshCookie = registration.getResponse().getHeader("Set-Cookie");
        assertThat(refreshCookie).doesNotContain(token);
        assertThat(objectMapper.readTree(registration.getResponse().getContentAsString()).path("data").has("refreshToken")).isFalse();

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("alice@example.com"));

        MvcResult refresh = mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(refreshCookie)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.email").value("alice@example.com"))
                .andExpect(header().string("Set-Cookie", containsString("youdemy_refresh=")))
                .andReturn();
        String refreshedToken = objectMapper.readTree(refresh.getResponse().getContentAsString()).path("data").path("token").asText();
        String rotatedCookie = refresh.getResponse().getHeader("Set-Cookie");
        assertThat(rotatedCookie).isNotEqualTo(refreshCookie);
        assertThat(refreshedToken).isNotBlank();

        mockMvc.perform(withCsrf(post("/api/auth/logout")).cookie(cookie(rotatedCookie)))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));

        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(rotatedCookie)))
                .andExpect(status().isUnauthorized());

        // login still works
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "alice@example.com",
                                "password", "supersecret"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(header().string("Set-Cookie", containsString("youdemy_refresh=")));
    }

    @Test
    void reuseDetectionRevokesEntireTokenFamily() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("email", "reuse@example.com", "password", "password123"));
        MvcResult registration = mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn();
        String firstCookie = registration.getResponse().getHeader("Set-Cookie");

        MvcResult rotation = mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(firstCookie)))
                .andExpect(status().isOk()).andReturn();
        String rotatedCookie = rotation.getResponse().getHeader("Set-Cookie");

        // Replaying the already-rotated token must revoke the whole family, including the active successor.
        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(firstCookie)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));

        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(rotatedCookie)))
                .andExpect(status().isUnauthorized());

        assertThat(refreshTokenRepository.findAll()).allSatisfy(token -> assertThat(token.getRevokedAt()).isNotNull());

        // A fresh login starts a new family.
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", containsString("youdemy_refresh=")));
    }

    @Test
    void storesOnlySha256HashOfHighEntropyRefreshToken() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "hash@example.com", "password", "password123"))))
                .andExpect(status().isCreated())
                .andReturn();

        String rawToken = rawRefreshToken(result.getResponse().getHeader("Set-Cookie"));
        assertThat(rawToken).hasSizeGreaterThanOrEqualTo(86); // >= 512 bits of base64url entropy

        assertThat(result.getResponse().getContentAsString()).doesNotContain(rawToken);
        assertThat(refreshTokenRepository.findAll()).hasSize(1);
        RefreshTokenEntity stored = refreshTokenRepository.findAll().get(0);
        assertThat(stored.getTokenHash()).hasSize(64).isEqualTo(sha256Hex(rawToken));
        assertThat(stored.getTokenHash()).doesNotContain(rawToken);
        assertThat(stored.getRevokedAt()).isNull();
        assertThat(stored.getExpiresAt()).isAfter(Instant.now().plusSeconds(29 * 24 * 3600));
    }

    @Test
    void refreshCookieIsHardenedForBrowserUse() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "cookie@example.com", "password", "password123"))))
                .andExpect(status().isCreated())
                .andReturn();
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertThat(setCookie).contains("HttpOnly", "SameSite=Lax", "Path=/api/auth", "Max-Age=2592000");
        assertThat(setCookie).doesNotContain("Secure"); // test profile uses HTTP
    }

    @Test
    void expiredRefreshTokenIsRejected() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "expired@example.com", "password", "password123"))))
                .andExpect(status().isCreated()).andReturn();
        String rawToken = rawRefreshToken(result.getResponse().getHeader("Set-Cookie"));

        RefreshTokenEntity stored = refreshTokenRepository.findByTokenHash(sha256Hex(rawToken)).orElseThrow();
        stored.setExpiresAt(Instant.now().minusSeconds(60));
        refreshTokenRepository.save(stored);

        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(result.getResponse().getHeader("Set-Cookie"))))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
    }

    @Test
    void csrfProtectionRejectsUnsafeCookieRequests() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "csrf@example.com", "password", "password123"))))
                .andExpect(status().isCreated()).andReturn();
        String refreshCookie = result.getResponse().getHeader("Set-Cookie");

        mockMvc.perform(post("/api/auth/refresh")
                        .header("Origin", ALLOWED_ORIGIN)
                        .cookie(cookie(refreshCookie)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(post("/api/auth/refresh")
                        .header("Origin", "https://evil.example")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(cookie(refreshCookie)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/auth/refresh")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(cookie(refreshCookie)))
                .andExpect(status().isForbidden());

        // Trusted Referer fallback still works.
        mockMvc.perform(post("/api/auth/refresh")
                        .header("Referer", ALLOWED_ORIGIN + "/settings")
                        .header("X-Requested-With", "XMLHttpRequest")
                        .cookie(cookie(refreshCookie)))
                .andExpect(status().isOk());
    }

    @Test
    void logoutAllRevokesOnlyTheCurrentUsersSessions() throws Exception {
        MvcResult first = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "multi@example.com", "password", "password123"))))
                .andExpect(status().isCreated()).andReturn();
        String firstCookie = first.getResponse().getHeader("Set-Cookie");
        String firstAccess = objectMapper.readTree(first.getResponse().getContentAsString()).path("data").path("token").asText();

        MvcResult second = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "multi@example.com", "password", "password123"))))
                .andExpect(status().isOk()).andReturn();
        String secondCookie = second.getResponse().getHeader("Set-Cookie");

        MvcResult other = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "other@example.com", "password", "password123"))))
                .andExpect(status().isCreated()).andReturn();
        String otherCookie = other.getResponse().getHeader("Set-Cookie");

        mockMvc.perform(withCsrf(post("/api/auth/logout-all"))
                        .header("Authorization", "Bearer " + firstAccess)
                        .cookie(cookie(firstCookie)))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));

        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(firstCookie)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(secondCookie)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(withCsrf(post("/api/auth/refresh")).cookie(cookie(otherCookie)))
                .andExpect(status().isOk());
    }

    @Test
    void invalidRefreshCookieIsRejected() throws Exception {
        mockMvc.perform(withCsrf(post("/api/auth/refresh"))
                        .cookie(new jakarta.servlet.http.Cookie("youdemy_refresh", "not-a-real-token")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
    }

    @Test
    void duplicateRegistrationReturnsConflict() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("email", "duplicate@example.com", "password", "password123"));
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));
    }

    @Test
    void validatesRegistrationInput() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "not-an-email", "password", "short"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.email").exists());
    }

    @Test
    void protectedEndpointRequiresValidToken() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer garbage"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidCredentialsReturnUnauthorized() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "bob@example.com", "password", "password123"))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "bob@example.com", "password", "wrong-password"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andExpect(header().doesNotExist("Set-Cookie"));
    }

    @Test
    void refreshWithoutCookieIsUnauthorized() throws Exception {
        mockMvc.perform(withCsrf(post("/api/auth/refresh")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
    }

    private MockHttpServletRequestBuilder withCsrf(MockHttpServletRequestBuilder builder) {
        return builder.header("Origin", ALLOWED_ORIGIN)
                .header("X-Requested-With", "XMLHttpRequest");
    }

    private String rawRefreshToken(String setCookieHeader) {
        return cookie(setCookieHeader).getValue();
    }

    private String sha256Hex(String value) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        StringBuilder hex = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            hex.append(Character.forDigit((b >>> 4) & 0xF, 16));
            hex.append(Character.forDigit(b & 0xF, 16));
        }
        return hex.toString();
    }

    private jakarta.servlet.http.Cookie cookie(String setCookieHeader) {
        String[] parts = setCookieHeader.split(";", 2)[0].split("=", 2);
        return new jakarta.servlet.http.Cookie(parts[0], parts[1]);
    }
}
