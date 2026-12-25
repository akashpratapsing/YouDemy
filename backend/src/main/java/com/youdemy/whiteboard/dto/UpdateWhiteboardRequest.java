package com.youdemy.whiteboard.dto;

import jakarta.validation.constraints.Size;

import java.util.Map;

public record UpdateWhiteboardRequest(
        @Size(max = 255, message = "Title must be at most 255 characters.")
        String title,
        Map<String, Object> documentData,
        String thumbnailUrl,
        Long expectedVersion
) {
}
