package com.youdemy.whiteboard.dto;

import java.time.Instant;
import java.util.UUID;

public record WhiteboardSummaryDto(
        UUID id,
        String title,
        String thumbnailUrl,
        boolean isFavorite,
        long version,
        Instant createdAt,
        Instant updatedAt
) {
}
