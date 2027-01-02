package com.youdemy.auth.service;

import com.youdemy.auth.dto.AuthResponse;
import com.youdemy.auth.dto.LoginRequest;
import com.youdemy.auth.dto.RegisterRequest;
import com.youdemy.auth.entity.RefreshTokenEntity;
import com.youdemy.auth.repository.RefreshTokenRepository;
import com.youdemy.common.exception.ConflictException;
import com.youdemy.config.JwtService;
import com.youdemy.user.dto.UserDto;
import com.youdemy.user.entity.UserEntity;
import com.youdemy.user.repository.UserRepository;
import com.youdemy.user.service.UserService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseCookie;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserService userService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final RefreshTokenService refreshTokenService;

    @Transactional
    public AuthSession register(RegisterRequest request, HttpServletRequest httpRequest) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("An account with this email already exists.");
        }

        UserEntity user = new UserEntity(email, passwordEncoder.encode(request.password()));
        user = userRepository.save(user);
        return issueSession(user, httpRequest);
    }

    @Transactional
    public AuthSession login(LoginRequest request, HttpServletRequest httpRequest) {
        String email = normalizeEmail(request.email());
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.password()));
        UserDetails principal = (UserDetails) authentication.getPrincipal();
        UUID userId = UUID.fromString(principal.getUsername());
        UserEntity user = userService.getById(userId);
        return issueSession(user, httpRequest);
    }

    public UserDto me() {
        return userService.currentUserDto();
    }

    /**
     * Rotates the refresh token inside the transaction. Rejections return a failure session
     * (rather than throwing) so that family revocation on reuse is committed, not rolled back.
     */
    @Transactional
    public AuthSession refresh(HttpServletRequest request) {
        String rawToken = readRefreshCookie(request);
        if (rawToken == null || rawToken.isBlank()) {
            return AuthSession.failure();
        }

        String tokenHash = refreshTokenService.hashToken(rawToken);
        RefreshTokenEntity existing = refreshTokenRepository.findByTokenHashForUpdate(tokenHash)
                .orElseGet(() -> null);
        if (existing == null) {
            return AuthSession.failure();
        }

        Instant now = Instant.now();
        if (existing.isReused()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            log.warn("Refresh token reuse detected for userId={} familyId={}",
                    existing.getUser().getId(), existing.getFamilyId());
            return AuthSession.failure();
        }
        if (existing.isExpired(now)) {
            existing.setRevokedAt(now);
            return AuthSession.failure();
        }

        UserEntity user = existing.getUser();
        // UserEntity has no disabled/status flag; the user FK guarantees the account still exists.

        String newRawToken = refreshTokenService.generateToken();
        RefreshTokenEntity replacement = new RefreshTokenEntity();
        replacement.setUser(user);
        replacement.setTokenHash(refreshTokenService.hashToken(newRawToken));
        replacement.setFamilyId(existing.getFamilyId());
        replacement.setExpiresAt(now.plus(refreshTokenService.refreshTokenTtl()));
        replacement.setUserAgent(trimToNull(request.getHeader("User-Agent"), 512));
        replacement.setIpAddress(trimToNull(resolveClientIp(request), 64));
        replacement = refreshTokenRepository.save(replacement);

        existing.setRevokedAt(now);
        existing.setLastUsedAt(now);
        existing.setReplacedBy(replacement);

        return new AuthSession(authResponse(user), refreshTokenService.buildRefreshCookie(newRawToken));
    }

    @Transactional
    public ResponseCookie logout(HttpServletRequest request) {
        String rawToken = readRefreshCookie(request);
        if (rawToken != null && !rawToken.isBlank()) {
            String tokenHash = refreshTokenService.hashToken(rawToken);
            refreshTokenRepository.findByTokenHashForUpdate(tokenHash).ifPresent(token -> {
                Instant now = Instant.now();
                if (token.getRevokedAt() == null) {
                    token.setRevokedAt(now);
                    token.setLastUsedAt(now);
                }
            });
        }
        return refreshTokenService.buildClearRefreshCookie();
    }

    @Transactional
    public ResponseCookie logoutAll() {
        UUID userId = userService.currentUserId();
        refreshTokenRepository.revokeAllForUser(userId, Instant.now());
        return refreshTokenService.buildClearRefreshCookie();
    }

    public ResponseCookie clearRefreshCookie() {
        return refreshTokenService.buildClearRefreshCookie();
    }

    private AuthSession issueSession(UserEntity user, HttpServletRequest request) {
        Instant now = Instant.now();
        String rawRefreshToken = refreshTokenService.generateToken();
        RefreshTokenEntity refreshToken = new RefreshTokenEntity();
        refreshToken.setUser(user);
        refreshToken.setTokenHash(refreshTokenService.hashToken(rawRefreshToken));
        refreshToken.setFamilyId(UUID.randomUUID());
        refreshToken.setExpiresAt(now.plus(refreshTokenService.refreshTokenTtl()));
        refreshToken.setUserAgent(trimToNull(request == null ? null : request.getHeader("User-Agent"), 512));
        refreshToken.setIpAddress(trimToNull(resolveClientIp(request), 64));
        refreshTokenRepository.save(refreshToken);
        return new AuthSession(authResponse(user), refreshTokenService.buildRefreshCookie(rawRefreshToken));
    }

    private AuthResponse authResponse(UserEntity user) {
        return new AuthResponse(jwtService.generateAccessToken(user.getId()), "Bearer", userService.toDto(user));
    }

    private String readRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie cookie : cookies) {
            if (refreshTokenService.cookieName().equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (request == null) return null;
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private String trimToNull(String value, int max) {
        if (value == null) return null;
        String trimmed = value.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }

    public record AuthSession(AuthResponse response, ResponseCookie refreshCookie) {
        public static AuthSession failure() {
            return new AuthSession(null, null);
        }

        public boolean isAuthenticated() {
            return response != null;
        }
    }
}
