package com.youdemy.auth.controller;

import com.youdemy.auth.dto.AuthResponse;
import com.youdemy.auth.dto.LoginRequest;
import com.youdemy.auth.dto.RegisterRequest;
import com.youdemy.auth.service.AuthService;
import com.youdemy.common.ApiResponse;
import com.youdemy.user.dto.UserDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request,
                                                              HttpServletRequest httpRequest) {
        AuthService.AuthSession session = authService.register(request, httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, session.refreshCookie().toString())
                .body(ApiResponse.ok(session.response(), "Account created successfully."));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request,
                                                           HttpServletRequest httpRequest) {
        AuthService.AuthSession session = authService.login(request, httpRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, session.refreshCookie().toString())
                .body(ApiResponse.ok(session.response(), "Signed in successfully."));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(HttpServletRequest httpRequest) {
        AuthService.AuthSession session = authService.refresh(httpRequest);
        if (!session.isAuthenticated()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .header(HttpHeaders.SET_COOKIE, authService.clearRefreshCookie().toString())
                    .body(Map.of(
                            "success", false,
                            "code", "UNAUTHORIZED",
                            "message", "Your session has expired. Please sign in again.",
                            "fieldErrors", Map.of(),
                            "timestamp", Instant.now().toString(),
                            "path", "/api/auth/refresh"
                    ));
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, session.refreshCookie().toString())
                .body(ApiResponse.ok(session.response(), "Session refreshed."));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest httpRequest) {
        ResponseCookie clearCookie = authService.logout(httpRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearCookie.toString())
                .body(ApiResponse.ok(null, "Signed out successfully."));
    }

    @PostMapping("/logout-all")
    public ResponseEntity<ApiResponse<Void>> logoutAll() {
        ResponseCookie clearCookie = authService.logoutAll();
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearCookie.toString())
                .body(ApiResponse.ok(null, "Signed out from all devices."));
    }

    @GetMapping("/me")
    public ApiResponse<UserDto> me() {
        return ApiResponse.ok(authService.me());
    }
}
