package com.youdemy.auth;

import com.youdemy.auth.service.RefreshTokenService;
import com.youdemy.config.JwtProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseCookie;

import static org.assertj.core.api.Assertions.assertThat;

class RefreshTokenServiceTest {

    private static JwtProperties productionProperties() {
        return new JwtProperties("secret", 15, 30, "youdemy_refresh", true, "Lax", "/api/auth", null);
    }

    @Test
    void generatesUniqueHighEntropyTokensWithSha256Hashes() {
        RefreshTokenService service = new RefreshTokenService(productionProperties());

        String first = service.generateToken();
        String second = service.generateToken();

        assertThat(first).isNotEqualTo(second);
        assertThat(first).hasSizeGreaterThanOrEqualTo(86); // 64 random bytes in base64url
        assertThat(service.hashToken(first)).hasSize(64).isNotEqualTo(first);
        assertThat(service.hashToken(first)).isEqualTo(service.hashToken(first));
        assertThat(service.hashToken(first)).isNotEqualTo(service.hashToken(second));
    }

    @Test
    void buildSecureCookieForProductionAndClearCookieWithSameAttributes() {
        RefreshTokenService service = new RefreshTokenService(productionProperties());

        ResponseCookie cookie = service.buildRefreshCookie("raw-token");
        assertThat(cookie.getName()).isEqualTo("youdemy_refresh");
        assertThat(cookie.getValue()).isEqualTo("raw-token");
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.isSecure()).isTrue();
        assertThat(cookie.getSameSite()).isEqualTo("Lax");
        assertThat(cookie.getPath()).isEqualTo("/api/auth");
        assertThat(cookie.getMaxAge().getSeconds()).isEqualTo(30L * 24 * 3600);

        ResponseCookie cleared = service.buildClearRefreshCookie();
        assertThat(cleared.getValue()).isEmpty();
        assertThat(cleared.getMaxAge().getSeconds()).isZero();
        assertThat(cleared.isHttpOnly()).isTrue();
        assertThat(cleared.isSecure()).isTrue();
        assertThat(cleared.getSameSite()).isEqualTo("Lax");
        assertThat(cleared.getPath()).isEqualTo("/api/auth");
    }
}
