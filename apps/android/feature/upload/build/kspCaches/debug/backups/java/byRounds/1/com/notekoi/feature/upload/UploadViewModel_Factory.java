package com.notekoi.feature.upload;

import android.content.Context;
import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.network.NoteKoiApi;
import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;

@ScopeMetadata
@QualifierMetadata("dagger.hilt.android.qualifiers.ApplicationContext")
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
public final class UploadViewModel_Factory implements Factory<UploadViewModel> {
  private final Provider<Context> contextProvider;

  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  public UploadViewModel_Factory(Provider<Context> contextProvider,
      Provider<NoteKoiApi> apiProvider, Provider<SessionManager> sessionManagerProvider) {
    this.contextProvider = contextProvider;
    this.apiProvider = apiProvider;
    this.sessionManagerProvider = sessionManagerProvider;
  }

  @Override
  public UploadViewModel get() {
    return newInstance(contextProvider.get(), apiProvider.get(), sessionManagerProvider.get());
  }

  public static UploadViewModel_Factory create(Provider<Context> contextProvider,
      Provider<NoteKoiApi> apiProvider, Provider<SessionManager> sessionManagerProvider) {
    return new UploadViewModel_Factory(contextProvider, apiProvider, sessionManagerProvider);
  }

  public static UploadViewModel newInstance(Context context, NoteKoiApi api,
      SessionManager sessionManager) {
    return new UploadViewModel(context, api, sessionManager);
  }
}
