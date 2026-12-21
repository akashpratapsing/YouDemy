package com.youdemy.notes.dto;

import com.youdemy.notes.entity.NoteSourceType;

import java.time.Instant;
import java.util.UUID;

public record NoteSummaryDto(
        UUID id,
        String title,
        String preview,
        String contentFormat,
        long version,
        Integer position,
        UUID collectionId,
        Instant createdAt,
        Instant updatedAt,
        NoteSourceDto source
) {
}

