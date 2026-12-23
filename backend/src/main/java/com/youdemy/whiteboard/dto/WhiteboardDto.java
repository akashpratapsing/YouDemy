package com.youdemy.whiteboard.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record WhiteboardDto(
        UUID id,
        String title,
        Map<String, Object> documentData,
        String thumbnailUrl,
        boolean isFavorite,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
}
