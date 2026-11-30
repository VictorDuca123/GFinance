package com.GFinance.backend.repository;

import com.GFinance.backend.model.Responsavel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResponsavelRepository extends JpaRepository<Responsavel, Long> {

    List<Responsavel> findByAtivoTrueOrderByNomeAsc();
}