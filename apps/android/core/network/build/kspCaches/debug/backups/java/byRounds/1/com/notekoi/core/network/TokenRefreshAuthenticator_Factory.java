package com.notekoi.core.network;

import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.auth.TokenStore;
import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;
import okhttp3.OkHttpClient;

@ScopeMetadata("javax.inject.Singleton")
@QualifierMetadata("javax.inject.Named")
@DaggerGenerated
@Generated(
    value = "dagger.internal.codegen.ComponentProcessor",
    comments = "https://dagger.dev"
)
@SuppressWarnings({
    "unchecked",
    "rawtypes",
    "KotlinInternal",
    "KotlinInternalInJava",
    "cast",
    "deprecation"
})
public final class TokenRefreshAuthenticator_Factory implements Factory<TokenRefreshAuthenticator> {
  private final Provider<TokenStore> tokenStoreProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  private final Provider<String> baseUrlProvider;

  private final Provider<OkHttpClient> refreshClientProvider;

  public TokenRefreshAuthenticator_Factory(Provider<TokenStore> tokenStoreProvider,
      Provider<SessionManager> sessionManagerProvider, Provider<String> baseUrlProvider,
      Provider<OkHttpClient> refreshClientProvider) {
    this.tokenStoreProvider = tokenStoreProvider;
    this.sessionManagerProvider = sessionManagerProvider;
    this.baseUrlProvider = baseUrlProvider;
    this.refreshClientProvider = refreshClientProvider;
  }

  @Override
  public TokenRefreshAuthenticator get() {
    return newInstance(tokenStoreProvider.get(), sessionManagerProvider.get(), baseUrlProvider.get(), refreshClientProvider.get());
  }

  public static TokenRefreshAuthenticator_Factory create(Provider<TokenStore> tokenStoreProvider,
      Provider<SessionManager> sessionManagerProvider, Provider<String> baseUrlProvider,
      Provider<OkHttpClient> refreshClientProvider) {
    return new TokenRefreshAuthenticator_Factory(tokenStoreProvider, sessionManagerProvider, baseUrlProvider, refreshClientProvider);
  }

  public static TokenRefreshAuthenticator newInstance(TokenStore tokenStore,
      SessionManager sessionManager, String baseUrl, OkHttpClient refreshClient) {
    return new TokenRefreshAuthenticator(tokenStore, sessionManager, baseUrl, refreshClient);
  }
}
