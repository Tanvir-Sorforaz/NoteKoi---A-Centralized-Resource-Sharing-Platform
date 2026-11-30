package com.notekoi.feature.myspace;

import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.database.DownloadedFileDao;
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
public final class MySpaceViewModel_Factory implements Factory<MySpaceViewModel> {
  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<DownloadedFileDao> downloadedFileDaoProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  public MySpaceViewModel_Factory(Provider<NoteKoiApi> apiProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<SessionManager> sessionManagerProvider) {
    this.apiProvider = apiProvider;
    this.downloadedFileDaoProvider = downloadedFileDaoProvider;
    this.sessionManagerProvider = sessionManagerProvider;
  }

  @Override
  public MySpaceViewModel get() {
    return newInstance(apiProvider.get(), downloadedFileDaoProvider.get(), sessionManagerProvider.get());
  }

  public static MySpaceViewModel_Factory create(Provider<NoteKoiApi> apiProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<SessionManager> sessionManagerProvider) {
    return new MySpaceViewModel_Factory(apiProvider, downloadedFileDaoProvider, sessionManagerProvider);
  }

  public static MySpaceViewModel newInstance(NoteKoiApi api, DownloadedFileDao downloadedFileDao,
      SessionManager sessionManager) {
    return new MySpaceViewModel(api, downloadedFileDao, sessionManager);
  }
}
