package com.axiora;

import org.keycloak.Config;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.EventListenerProviderFactory;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;

public class RoleSyncEventListenerFactory implements EventListenerProviderFactory {
    @Override public String getId() { return "axiora-role-sync"; }
    @Override public EventListenerProvider create(KeycloakSession session) { return new RoleSyncEventListener(session); }
    @Override public void init(Config.Scope config) {}
    @Override public void postInit(KeycloakSessionFactory factory) {}
    @Override public void close() {}
}
