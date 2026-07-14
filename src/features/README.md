# Client feature modules

Feature controllers consume only the provider-neutral `/api/v1` client boundary. Presentation
components do not import infrastructure, database, or provider implementations and do not perform
authoritative financial arithmetic.
