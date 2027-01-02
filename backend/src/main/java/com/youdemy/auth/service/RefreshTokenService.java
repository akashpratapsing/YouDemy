package com.youdemy.auth.service;

import com.youdemy.config.JwtProperties;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;

@Component
public class RefreshTokenService {

    private static final int TOKEN_BYTES = 64; // 512 bits

    private final SecureRandom secureRandom = new SecureRandom();
    private final Duration refreshTokenTtl;
    private final String cookieName;
    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final String cookiePath;
    private final String cookieDomain;

    public RefreshTokenService(JwtProperties properties) {
        this.refreshTokenTtl = Duration.ofDays(properties.refreshTokenDays());
        this.cookieName = properties.refreshCookieName();
        this.cookieSecure = properties.refreshCookieSecure();
        this.cookieSameSite = properties.refreshCookieSameSite();
        this.cookiePath = properties.refreshCookiePath();
        this.cookieDomain = properties.refreshCookieDomain();
    }

    public String generateToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hashed.length * 2);
            for (byte b : hashed) {
                hex.append(Character.forDigit((b >>> 4) & 0xF, 16));
                hex.append(Character.forDigit(b & 0xF, 16));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }

    public ResponseCookie buildRefreshCookie(String rawToken) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(cookieName, rawToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path(cookiePath)
                .maxAge(refreshTokenTtl);
        if (cookieDomain != null) {
            builder.domain(cookieDomain);
        }
        return builder.build();
    }

    public ResponseCookie buildClearRefreshCookie() {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(cookieName, "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path(cookiePath)
                .maxAge(Duration.ZERO);
        if (cookieDomain != null) {
            builder.domain(cookieDomain);
        }
        return builder.build();
    }

    public Duration refreshTokenTtl() {
        return refreshTokenTtl;
    }

    public String cookieName() {
        return cookieName;
    }
}
