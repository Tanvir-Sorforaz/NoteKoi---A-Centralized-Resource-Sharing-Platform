package com.notekoi.feature.review;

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
public final class ReviewViewModel_Factory implements Factory<ReviewViewModel> {
  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  public ReviewViewModel_Factory(Provider<NoteKoiApi> apiProvider,
      Provider<SessionManager> sessionManagerProvider) {
    this.apiProvider = apiProvider;
    this.sessionManagerProvider = sessionManagerProvider;
  }

  @Override
  public ReviewViewModel get() {
    return newInstance(apiProvider.get(), sessionManagerProvider.get());
  }

  public static ReviewViewModel_Factory create(Provider<NoteKoiApi> apiProvider,
      Provider<SessionManager> sessionManagerProvider) {
    return new ReviewViewModel_Factory(apiProvider, sessionManagerProvider);
  }

  public static ReviewViewModel newInstance(NoteKoiApi api, SessionManager sessionManager) {
    return new ReviewViewModel(api, sessionManager);
  }
}
