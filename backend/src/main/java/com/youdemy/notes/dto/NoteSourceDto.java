package com.youdemy.notes.dto;

import com.youdemy.notes.entity.NoteSourceType;

import java.time.Instant;
import java.util.UUID;

public record NoteSourceDto(
        NoteSourceType type,
        UUID playlistId,
        UUID videoId,
        String playlistTitle,
        String videoTitle,
        boolean detached
) {
}
