package com.youdemy.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(List<String> allowedOrigins) {
    public List<String> allowedOrigins() {
        if (allowedOrigins == null) {
            return List.of("http://localhost:5173", "http://localhost:3000");
        }
        List<String> trimmed = allowedOrigins.stream()
                .filter(origin -> origin != null && !origin.isBlank())
                .map(String::trim)
                .toList();
        return trimmed.isEmpty() ? List.of("http://localhost:5173", "http://localhost:3000") : trimmed;
    }
}
