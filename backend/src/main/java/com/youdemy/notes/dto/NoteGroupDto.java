package com.youdemy.notes.dto;

import java.util.List;
import java.util.UUID;

public record NoteGroupDto(
        UUID playlistId,
        String playlistTitle,
        boolean standalone,
        long noteCount,
        List<NoteSummaryDto> notes
) {
}
