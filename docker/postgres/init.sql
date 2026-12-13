-- Create a dedicated isolated database for automated tests
SELECT 'CREATE DATABASE eventora_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'eventora_test')\gexec
