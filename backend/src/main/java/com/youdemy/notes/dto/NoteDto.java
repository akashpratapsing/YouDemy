package com.youdemy.notes.dto;

import com.youdemy.notes.entity.NoteSourceType;

import java.time.Instant;
import java.util.UUID;

public record NoteDto(
        UUID id,
        String title,
        String content,
        String contentFormat,
        long version,
        Integer position,
        UUID collectionId,
        Instant createdAt,
        Instant updatedAt,
        NoteSourceDto source
) {
    public static NoteDto emptyVideo(UUID videoId) {
        return new NoteDto(null, "", "", "JSON", 0, null, null, null, null,
                new NoteSourceDto(NoteSourceType.VIDEO, null, videoId, null, null, false));
    }
}

