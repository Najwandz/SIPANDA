package com.sipanda.model;

public class Truck extends Vehicle {
    public Truck(String licensePlate, String ownerName) {
        super(licensePlate, ownerName);
    }

    @Override
    public String getVehicleType() {
        return "TRUCK";
    }

    @Override
    public double calculateProgressiveFee(long hours) {
        if (hours <= 1) return 10000.0;
        double fee = 10000.0 + (hours - 1) * 6000.0;
        return Math.min(fee, 70000.0);
    }
}
