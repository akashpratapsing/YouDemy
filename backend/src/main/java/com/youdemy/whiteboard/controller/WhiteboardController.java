package com.youdemy.whiteboard.controller;

import com.youdemy.common.ApiResponse;
import com.youdemy.user.service.UserService;
import com.youdemy.whiteboard.dto.CreateWhiteboardRequest;
import com.youdemy.whiteboard.dto.PatchWhiteboardRequest;
import com.youdemy.whiteboard.dto.UpdateWhiteboardRequest;
import com.youdemy.whiteboard.dto.WhiteboardDto;
import com.youdemy.whiteboard.dto.WhiteboardSummaryDto;
import com.youdemy.whiteboard.service.WhiteboardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/whiteboards")
@RequiredArgsConstructor
public class WhiteboardController {

    private final WhiteboardService whiteboardService;
    private final UserService userService;

    @GetMapping
    public ApiResponse<List<WhiteboardSummaryDto>> list(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "updated_desc") String sort) {
        return ApiResponse.ok(whiteboardService.listWhiteboards(userService.currentUserId(), q, sort));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<WhiteboardDto>> create(
            @Valid @RequestBody(required = false) CreateWhiteboardRequest request) {
        WhiteboardDto created = whiteboardService.createWhiteboard(userService.currentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(created, "Whiteboard created."));
    }

    @GetMapping("/{whiteboardId}")
    public ApiResponse<WhiteboardDto> get(@PathVariable UUID whiteboardId) {
        return ApiResponse.ok(whiteboardService.getWhiteboard(userService.currentUserId(), whiteboardId));
    }

    @PutMapping("/{whiteboardId}")
    public ApiResponse<WhiteboardDto> update(@PathVariable UUID whiteboardId,
                                             @Valid @RequestBody UpdateWhiteboardRequest request) {
        return ApiResponse.ok(
                whiteboardService.updateWhiteboard(userService.currentUserId(), whiteboardId, request),
                "Whiteboard saved.");
    }

    @PatchMapping("/{whiteboardId}")
    public ApiResponse<WhiteboardDto> patch(@PathVariable UUID whiteboardId,
                                            @Valid @RequestBody PatchWhiteboardRequest request) {
        return ApiResponse.ok(
                whiteboardService.patchWhiteboard(userService.currentUserId(), whiteboardId, request),
                "Whiteboard updated.");
    }

    @PostMapping("/{whiteboardId}/duplicate")
    public ResponseEntity<ApiResponse<WhiteboardDto>> duplicate(@PathVariable UUID whiteboardId) {
        WhiteboardDto duplicated = whiteboardService.duplicateWhiteboard(userService.currentUserId(), whiteboardId);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(duplicated, "Whiteboard duplicated."));
    }

    @DeleteMapping("/{whiteboardId}")
    public ApiResponse<Void> delete(@PathVariable UUID whiteboardId) {
        whiteboardService.deleteWhiteboard(userService.currentUserId(), whiteboardId);
        return ApiResponse.ok(null, "Whiteboard deleted.");
    }
}
