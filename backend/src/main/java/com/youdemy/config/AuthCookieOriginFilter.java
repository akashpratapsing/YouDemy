package com.youdemy.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * CSRF mitigation for cookie-authenticated auth endpoints.
 * Requires a non-simple custom header and a trusted Origin/Referer from the configured CORS allow-list.
 * Registered directly inside SecurityFilterChain (not as a servlet @Component) so it always runs before authorization.
 */
public class AuthCookieOriginFilter extends OncePerRequestFilter {

    private static final Set<String> PROTECTED_PATHS = Set.of(
            "/api/auth/refresh", "/api/auth/logout", "/api/auth/logout-all");

    private final Set<String> allowedOrigins;

    public AuthCookieOriginFilter(CorsProperties corsProperties) {
        this.allowedOrigins = corsProperties.allowedOrigins().stream()
                .map(this::normalizeOrigin)
                .collect(Collectors.toSet());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if ("POST".equalsIgnoreCase(request.getMethod()) && PROTECTED_PATHS.contains(path)) {
            String customHeader = request.getHeader("X-Requested-With");
            String origin = request.getHeader("Origin");
            String source = (origin != null && !origin.isBlank()) ? origin : request.getHeader("Referer");
            if (!"XMLHttpRequest".equalsIgnoreCase(customHeader)
                    || source == null || source.isBlank() || !isAllowed(source)) {
                response.setStatus(HttpStatus.FORBIDDEN.value());
                response.setContentType("application/json");
                response.getWriter().write("{\"success\":false,\"code\":\"FORBIDDEN\","
                        + "\"message\":\"Invalid request origin.\",\"fieldErrors\":{},"
                        + "\"timestamp\":\"" + Instant.now().toString() + "\",\"path\":\"" + path + "\"}");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }

    private boolean isAllowed(String source) {
        String normalized = normalizeOrigin(source);
        return normalized != null && allowedOrigins.contains(normalized);
    }

    private String normalizeOrigin(String value) {
        if (value == null) return null;
        try {
            URI uri = URI.create(value.trim());
            if (uri.getScheme() == null || uri.getHost() == null) return null;
            int port = uri.getPort();
            String portPart = port == -1 ? "" : ":" + port;
            return uri.getScheme().toLowerCase() + "://" + uri.getHost().toLowerCase() + portPart;
        } catch (Exception e) {
            return null;
        }
    }
}
