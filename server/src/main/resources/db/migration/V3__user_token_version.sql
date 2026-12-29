-- a login token carries this number and works only while it matches, so raising it ends every earlier login
ALTER TABLE careercrack.users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;
