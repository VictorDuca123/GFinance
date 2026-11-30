package com.GFinance.backend.repository;

import com.GFinance.backend.model.ChaveIdempotencia;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChaveIdempotenciaRepository extends JpaRepository<ChaveIdempotencia, String> {
}