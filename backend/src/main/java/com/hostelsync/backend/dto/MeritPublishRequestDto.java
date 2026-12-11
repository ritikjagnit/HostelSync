package com.hostelsync.backend.dto;

public record MeritPublishRequestDto(
        boolean published,
        String meritListTitle
) {}
