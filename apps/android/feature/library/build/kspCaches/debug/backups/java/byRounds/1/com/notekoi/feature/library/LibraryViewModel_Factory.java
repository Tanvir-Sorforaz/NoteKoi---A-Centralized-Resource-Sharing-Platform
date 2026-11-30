package com.notekoi.feature.library;

import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.network.NoteKoiApi;
import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;

@ScopeMetadata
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
public final class LibraryViewModel_Factory implements Factory<LibraryViewModel> {
  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  public LibraryViewModel_Factory(Provider<NoteKoiApi> apiProvider,
      Provider<SessionManager> sessionManagerProvider) {
    this.apiProvider = apiProvider;
    this.sessionManagerProvider = sessionManagerProvider;
  }

  @Override
  public LibraryViewModel get() {
    return newInstance(apiProvider.get(), sessionManagerProvider.get());
  }

  public static LibraryViewModel_Factory create(Provider<NoteKoiApi> apiProvider,
      Provider<SessionManager> sessionManagerProvider) {
    return new LibraryViewModel_Factory(apiProvider, sessionManagerProvider);
  }

  public static LibraryViewModel newInstance(NoteKoiApi api, SessionManager sessionManager) {
    return new LibraryViewModel(api, sessionManager);
  }
}
