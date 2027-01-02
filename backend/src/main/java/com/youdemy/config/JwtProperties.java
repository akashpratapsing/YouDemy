package com.youdemy.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        String secret,
        long accessTokenMinutes,
        long refreshTokenDays,
        String refreshCookieName,
        boolean refreshCookieSecure,
        String refreshCookieSameSite,
        String refreshCookiePath,
        String refreshCookieDomain
) {
    public long refreshTokenDays() {
        return refreshTokenDays > 0 ? refreshTokenDays : 30;
    }

    public String refreshCookieName() {
        return (refreshCookieName == null || refreshCookieName.isBlank()) ? "youdemy_refresh" : refreshCookieName;
    }

    public String refreshCookieSameSite() {
        return (refreshCookieSameSite == null || refreshCookieSameSite.isBlank()) ? "Lax" : refreshCookieSameSite;
    }

    public String refreshCookiePath() {
        return (refreshCookiePath == null || refreshCookiePath.isBlank()) ? "/api/auth" : refreshCookiePath;
    }

    public String refreshCookieDomain() {
        return (refreshCookieDomain == null || refreshCookieDomain.isBlank()) ? null : refreshCookieDomain;
    }
}
