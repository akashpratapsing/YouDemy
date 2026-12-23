package com.youdemy.whiteboard.dto;

import jakarta.validation.constraints.Size;

public record PatchWhiteboardRequest(
        @Size(max = 255, message = "Title must be at most 255 characters.")
        String title,
        Boolean isFavorite,
        String thumbnailUrl
) {
}
