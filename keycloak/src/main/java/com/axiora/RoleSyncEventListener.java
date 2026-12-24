package com.axiora;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.keycloak.events.Event;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.admin.AdminEvent;
import org.keycloak.events.admin.OperationType;
import org.keycloak.events.admin.ResourceType;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.RealmModel;
import org.keycloak.models.RoleModel;
import org.keycloak.models.UserModel;

import java.util.List;

public class RoleSyncEventListener implements EventListenerProvider {
    private static final List<String> APPLICATION_ROLES =
        List.of("ORG_ADMIN", "HR", "RECEPTIONIST", "DOCTOR", "NURSE", "MANAGER");
    private final KeycloakSession session;
    private final ObjectMapper mapper = new ObjectMapper();

    public RoleSyncEventListener(KeycloakSession session) {
        this.session = session;
    }

    @Override public void onEvent(Event event) {}

    @Override
    public void onEvent(AdminEvent event, boolean includeRepresentation) {
        if (event.getResourceType() != ResourceType.USER ||
            (event.getOperationType() != OperationType.UPDATE &&
             event.getOperationType() != OperationType.CREATE)) {
            return;
        }
        String path = event.getResourcePath();
        if (path == null || !path.startsWith("users/")) return;

        RealmModel realm = session.realms().getRealm(event.getRealmId());
        if (realm == null) return;
        String userId = path.substring("users/".length()).split("/")[0];
        UserModel user = session.users().getUserById(realm, userId);
        if (user == null) return;

        String selected = employeeRole(event.getRepresentation(), user);
        if (selected == null) return;

        for (String roleName : APPLICATION_ROLES) {
            RoleModel role = realm.getRole(roleName);
            if (role != null) user.deleteRoleMapping(role);
        }
        if (!APPLICATION_ROLES.contains(selected)) return;
        RoleModel selectedRole = realm.getRole(selected);
        if (selectedRole != null) user.grantRole(selectedRole);
    }

    private String employeeRole(String representation, UserModel user) {
        if (representation != null) {
            try {
                JsonNode root = mapper.readTree(representation);
                JsonNode attributes = root.get("attributes");
                if (attributes != null && attributes.has("employeeRole")) {
                    JsonNode values = attributes.get("employeeRole");
                    if (values.isArray() && !values.isEmpty()) return values.get(0).asText("");
                    if (values.isTextual()) return values.asText("");
                }
            } catch (Exception ignored) {}
        }
        List<String> values = user.getAttributeStream("employeeRole").toList();
        return values.isEmpty() ? null : values.get(0);
    }

    @Override public void close() {}
}
