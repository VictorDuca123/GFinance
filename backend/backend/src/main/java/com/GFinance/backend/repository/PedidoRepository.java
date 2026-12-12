package com.GFinance.backend.repository;

import com.GFinance.backend.model.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    @Query("SELECT p FROM Pedido p JOIN FETCH p.responsavel " +
            "WHERE p.cliente.id = :clienteId ORDER BY p.dataHoraRegistro DESC, p.id DESC")
    List<Pedido> listarDoCliente(@Param("clienteId") Long clienteId);
}
