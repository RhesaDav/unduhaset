DELETE FROM "role_permissions"
WHERE "permissionId" IN (
    SELECT "id" FROM "permissions" WHERE "name" = 'pricing:manage'
);

DELETE FROM "permissions" WHERE "name" = 'pricing:manage';
