package com.careercrack.careercrack.reminder;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Turns on @Scheduled methods. Harmless if you already have @EnableScheduling somewhere else. */
@Configuration
@EnableScheduling
public class SchedulingConfig {}
