package com.careercrack.careercrack.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Login tokens. A token names an account by its id, which is never used again, and carries the account's token
 * version, which changes when the password changes or the person logs out.
 */
@Component
public class JwtService {

    private static final String VERSION_CLAIM = "ver";

    private final String secretKey;
    private final long expirationMillis;

    public JwtService(@Value("${jwt.secret}") String secretKey, @Value("${jwt.expiration}") long expirationMillis) {
        this.secretKey = secretKey;
        this.expirationMillis = expirationMillis;
    }

    public record TokenClaims(Long userId, int tokenVersion) {}

    private SecretKey getSignKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(Long userId, int tokenVersion) {
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim(VERSION_CLAIM, tokenVersion)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + expirationMillis))
                .signWith(getSignKey(), Jwts.SIG.HS256)
                .compact();
    }

    /**
     * What a token says, if this server signed it and it has not expired. Anything else is a JwtException.
     * The caller still has to compare the version with the account's.
     */
    public TokenClaims read(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(getSignKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
        Integer version = claims.get(VERSION_CLAIM, Integer.class);
        // tokens from before versions named the user and have none
        if (version == null || claims.getSubject() == null) {
            throw new MalformedJwtException("Not a current login token");
        }
        try {
            return new TokenClaims(Long.valueOf(claims.getSubject()), version);
        } catch (NumberFormatException e) {
            throw new MalformedJwtException("Not a current login token");
        }
    }
}
