-- Exclusão de clientes e fornecedores.
-- Sem marcar nada, só o cadastro sai: as entradas/saídas continuam nos relatórios, sem dono.
ALTER TABLE recebimento ALTER COLUMN id_cliente DROP NOT NULL;
ALTER TABLE saida ALTER COLUMN id_fornecedor DROP NOT NULL;

-- Tirar o dono de uma entrada/saída não é uma edição feita por alguém: não vai para o histórico.
DROP TRIGGER trg_recebimento_historico ON recebimento;
CREATE TRIGGER trg_recebimento_historico AFTER INSERT OR UPDATE ON recebimento
    FOR EACH ROW WHEN (NEW.id_cliente IS NOT NULL)
    EXECUTE FUNCTION fn_registrar_historico('RECEBIMENTO', 'id_recebimento');

DROP TRIGGER trg_saida_historico ON saida;
CREATE TRIGGER trg_saida_historico AFTER INSERT OR UPDATE ON saida
    FOR EACH ROW WHEN (NEW.id_fornecedor IS NOT NULL)
    EXECUTE FUNCTION fn_registrar_historico('SAIDA', 'id_saida');

-- A exclusão fica registrada no histórico.
ALTER TABLE historico DROP CONSTRAINT chk_historico_acao;
ALTER TABLE historico ADD CONSTRAINT chk_historico_acao CHECK (acao IN ('INCLUSAO', 'EDICAO', 'EXCLUSAO'));
