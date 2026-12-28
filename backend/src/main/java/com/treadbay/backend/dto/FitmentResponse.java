package com.treadbay.backend.dto;

import com.treadbay.backend.service.WheelSizeClient;
import java.util.List;

/**
 * The tires and wheels that fit a car.
 * model is null when none of the models clearly is this car, so someone has to pick one.
 */
public record FitmentResponse(List<ModelOption> models, String model, List<Version> versions) {

    public record ModelOption(String slug, String name) {
        public static ModelOption from(WheelSizeClient.Model m) {
            return new ModelOption(m.slug(), m.name());
        }
    }

    public record Version(String id, String name, List<String> trims, String boltPattern, String centerBore,
        String fasteners, String torque, List<Setup> setups) {

        public static Version from(WheelSizeClient.Version v) {
            var t = v.technical();
            var nuts = t == null ? null : t.fasteners();
            return new Version(v.slug(), v.name(), v.trimLevels() == null ? List.of() : v.trimLevels(),
                t == null ? null : t.boltPattern(), t == null ? null : t.centerBore(),
                nuts == null || nuts.type() == null ? null
                    : nuts.threadSize() == null ? nuts.type() : nuts.type() + " " + nuts.threadSize(),
                t == null ? null : t.torque(),
                v.wheels() == null ? List.of() : v.wheels().stream().map(Setup::from).toList());
        }
    }

    /** Rear is null when both axles use the same tire. factory means the car was sold with it. */
    public record Setup(boolean factory, Tire front, Tire rear, Double frontPsi, Double rearPsi) {
        static Setup from(WheelSizeClient.Wheels w) {
            return new Setup(w.stock(), Tire.from(w.front()), Tire.from(w.rear()), psi(w.front()), psi(w.rear()));
        }

        private static Double psi(WheelSizeClient.Axle axle) {
            return axle == null || axle.pressure() == null ? null : axle.pressure().psi();
        }
    }

    /** size is such as 215/55R16, and label adds the load and speed rating. */
    public record Tire(String size, String label, String rim) {
        static Tire from(WheelSizeClient.Axle axle) {
            if (axle == null || axle.tire() == null || axle.tire().isBlank()) return null;
            return new Tire(axle.tire(), axle.tireFull(), axle.rim());
        }
    }
}
