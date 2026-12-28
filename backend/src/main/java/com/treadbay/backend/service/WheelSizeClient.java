package com.treadbay.backend.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * The only class that talks to Wheel-Size. Every call counts toward a daily limit, and their terms
 * only allow searches that a person asked for, so never call this from a background job.
 * Its methods throw RestClientException when Wheel-Size refuses or can't be reached.
 */
@Component
public class WheelSizeClient {

    public record Model(String slug, String name) {}

    /** One engine or trim group of a model, with every wheel setup that fits it. */
    public record Version(String slug, String name, @JsonProperty("trim_levels") List<String> trimLevels,
        Technical technical, List<Wheels> wheels) {}

    public record Technical(@JsonProperty("bolt_pattern") String boltPattern,
        @JsonProperty("centre_bore") String centerBore,
        @JsonProperty("wheel_fasteners") Fasteners fasteners,
        @JsonProperty("wheel_tightening_torque") String torque) {}

    public record Fasteners(String type, @JsonProperty("thread_size") String threadSize) {}

    /** The rear has no tire of its own when it is the same as the front, but it can have its own pressure. */
    public record Wheels(@JsonProperty("is_stock") boolean stock, Axle front, Axle rear) {}

    public record Axle(String tire, @JsonProperty("tire_full") String tireFull, String rim,
        @JsonProperty("tire_pressure") Pressure pressure) {}

    public record Pressure(Double psi) {}

    private record Page<T>(List<T> data) {}

    private final RestClient http;
    private final String key;

    // set this as an environment variable; never put it in the code
    public WheelSizeClient(@Value("${WHEELSIZE_API_KEY:}") String key) {
        this.key = key.trim();
        var requests = new JdkClientHttpRequestFactory();
        requests.setReadTimeout(Duration.ofSeconds(15));
        this.http = RestClient.builder().baseUrl("https://api.wheel-size.com/v2").requestFactory(requests).build();
    }

    public boolean configured() {
        return !key.isBlank();
    }

    /** The models a make sold in the US that year; empty when the make is unknown. */
    public List<Model> models(String make, int year) {
        return http.get().uri("/models/?make={make}&year={year}&region=usdm&user_key={key}", make, year, key)
            .retrieve().body(new ParameterizedTypeReference<Page<Model>>() {}).data();
    }

    public List<Version> versions(String make, String model, int year) {
        return http.get()
            .uri("/search/by_model/?make={make}&model={model}&year={year}&region=usdm&limit=100&user_key={key}",
                make, model, year, key)
            .retrieve().body(new ParameterizedTypeReference<Page<Version>>() {}).data();
    }
}
