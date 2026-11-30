package com.notekoi.core.network;

import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.Preconditions;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;
import okhttp3.OkHttpClient;

@ScopeMetadata("javax.inject.Singleton")
@QualifierMetadata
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
public final class NetworkModule_ProvideOkHttpClientFactory implements Factory<OkHttpClient> {
  private final Provider<AuthInterceptor> authInterceptorProvider;

  private final Provider<ProtectedClientInterceptor> protectedClientInterceptorProvider;

  private final Provider<TokenRefreshAuthenticator> tokenRefreshAuthenticatorProvider;

  public NetworkModule_ProvideOkHttpClientFactory(Provider<AuthInterceptor> authInterceptorProvider,
      Provider<ProtectedClientInterceptor> protectedClientInterceptorProvider,
      Provider<TokenRefreshAuthenticator> tokenRefreshAuthenticatorProvider) {
    this.authInterceptorProvider = authInterceptorProvider;
    this.protectedClientInterceptorProvider = protectedClientInterceptorProvider;
    this.tokenRefreshAuthenticatorProvider = tokenRefreshAuthenticatorProvider;
  }

  @Override
  public OkHttpClient get() {
    return provideOkHttpClient(authInterceptorProvider.get(), protectedClientInterceptorProvider.get(), tokenRefreshAuthenticatorProvider.get());
  }

  public static NetworkModule_ProvideOkHttpClientFactory create(
      Provider<AuthInterceptor> authInterceptorProvider,
      Provider<ProtectedClientInterceptor> protectedClientInterceptorProvider,
      Provider<TokenRefreshAuthenticator> tokenRefreshAuthenticatorProvider) {
    return new NetworkModule_ProvideOkHttpClientFactory(authInterceptorProvider, protectedClientInterceptorProvider, tokenRefreshAuthenticatorProvider);
  }

  public static OkHttpClient provideOkHttpClient(AuthInterceptor authInterceptor,
      ProtectedClientInterceptor protectedClientInterceptor,
      TokenRefreshAuthenticator tokenRefreshAuthenticator) {
    return Preconditions.checkNotNullFromProvides(NetworkModule.INSTANCE.provideOkHttpClient(authInterceptor, protectedClientInterceptor, tokenRefreshAuthenticator));
  }
}
