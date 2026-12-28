package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.treadbay.backend.dto.FitmentResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/** Talks to a pretend Wheel-Size, so no lookups are used up. */
class WheelSizeClientTest {

    private final WheelSizeClient wheelSize = new WheelSizeClient("key1");
    private final RestClient.Builder builder = RestClient.builder().baseUrl("https://wheels.test");
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    WheelSizeClientTest() {
        ReflectionTestUtils.setField(wheelSize, "http", builder.build());
    }

    @Test
    void needsAKey() {
        assertTrue(wheelSize.configured());
        assertFalse(new WheelSizeClient(" ").configured());
    }

    @Test
    void listsModels() {
        server.expect(requestTo("https://wheels.test/models/?make=honda&year=2019&region=usdm&user_key=key1"))
            .andRespond(withSuccess("{\"data\":[{\"slug\":\"cr-v\",\"name\":\"CR-V\",\"regions\":[\"usdm\"]}]}",
                MediaType.APPLICATION_JSON));
        assertEquals(List.of(new WheelSizeClient.Model("cr-v", "CR-V")), wheelSize.models("honda", 2019));
    }

    @Test
    void readsWheelSetups() {
        server.expect(queryParam("model", "mustang")).andExpect(queryParam("region", "usdm")).andRespond(withSuccess("""
            {"data":[{"slug":"a1","name":"5.0 Ti-VCT","trim_levels":["GT"],
              "technical":{"wheel_fasteners":{"type":"Lug nuts","thread_size":"M14 x 1.5"},
                "wheel_tightening_torque":"204 Nm","centre_bore":"70.5","bolt_pattern":"5x114.3"},
              "wheels":[
                {"is_stock":true,
                  "front":{"rim":"8Jx18 ET40","tire_full":"235/50ZR18 97W","tire":"235/50ZR18","tire_pressure":{"psi":33}},
                  "rear":{"rim":"","tire_full":"","tire":"","tire_pressure":{"psi":32}}},
                {"is_stock":false,
                  "front":{"rim":"9Jx19 ET45","tire_full":"255/40ZR19 96W","tire":"255/40ZR19","tire_pressure":null},
                  "rear":{"rim":"9.5Jx19 ET52.5","tire_full":"275/40ZR19 98W","tire":"275/40ZR19","tire_pressure":null}}]},
             {"slug":"a2","name":"Bare","technical":null,"wheels":null}]}""", MediaType.APPLICATION_JSON));
        var versions = wheelSize.versions("ford", "mustang", 2019).stream().map(FitmentResponse.Version::from).toList();
        assertEquals(new FitmentResponse.Version("a1", "5.0 Ti-VCT", List.of("GT"), "5x114.3", "70.5",
            "Lug nuts M14 x 1.5", "204 Nm", List.of(
                new FitmentResponse.Setup(true, new FitmentResponse.Tire("235/50ZR18", "235/50ZR18 97W", "8Jx18 ET40"),
                    null, 33.0, 32.0),
                new FitmentResponse.Setup(false, new FitmentResponse.Tire("255/40ZR19", "255/40ZR19 96W", "9Jx19 ET45"),
                    new FitmentResponse.Tire("275/40ZR19", "275/40ZR19 98W", "9.5Jx19 ET52.5"), null, null))),
            versions.get(0));
        assertEquals(List.of(), versions.get(1).setups());
    }
}
