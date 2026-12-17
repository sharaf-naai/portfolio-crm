// Sample mode never falls through to a configured database.
export const preview = process.env.CLIENTOS_MODE !== "database";
