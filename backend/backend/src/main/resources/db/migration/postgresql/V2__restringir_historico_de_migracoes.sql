DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gfinance_app') THEN
        REVOKE ALL ON TABLE flyway_schema_history FROM gfinance_app;
    END IF;
END
$$;
