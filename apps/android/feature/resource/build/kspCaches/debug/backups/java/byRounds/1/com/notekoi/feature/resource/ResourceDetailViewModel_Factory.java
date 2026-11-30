package com.notekoi.feature.resource;

import android.content.Context;
import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.database.DownloadedFileDao;
import com.notekoi.core.database.ProtectedFileVault;
import com.notekoi.core.database.ReadingProgressDao;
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
public final class ResourceDetailViewModel_Factory implements Factory<ResourceDetailViewModel> {
  private final Provider<Context> contextProvider;

  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  private final Provider<DownloadedFileDao> downloadedFileDaoProvider;

  private final Provider<ReadingProgressDao> readingProgressDaoProvider;

  private final Provider<ProtectedFileVault> protectedFileVaultProvider;

  public ResourceDetailViewModel_Factory(Provider<Context> contextProvider,
      Provider<NoteKoiApi> apiProvider, Provider<SessionManager> sessionManagerProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider,
      Provider<ProtectedFileVault> protectedFileVaultProvider) {
    this.contextProvider = contextProvider;
    this.apiProvider = apiProvider;
    this.sessionManagerProvider = sessionManagerProvider;
    this.downloadedFileDaoProvider = downloadedFileDaoProvider;
    this.readingProgressDaoProvider = readingProgressDaoProvider;
    this.protectedFileVaultProvider = protectedFileVaultProvider;
  }

  @Override
  public ResourceDetailViewModel get() {
    return newInstance(contextProvider.get(), apiProvider.get(), sessionManagerProvider.get(), downloadedFileDaoProvider.get(), readingProgressDaoProvider.get(), protectedFileVaultProvider.get());
  }

  public static ResourceDetailViewModel_Factory create(Provider<Context> contextProvider,
      Provider<NoteKoiApi> apiProvider, Provider<SessionManager> sessionManagerProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider,
      Provider<ProtectedFileVault> protectedFileVaultProvider) {
    return new ResourceDetailViewModel_Factory(contextProvider, apiProvider, sessionManagerProvider, downloadedFileDaoProvider, readingProgressDaoProvider, protectedFileVaultProvider);
  }

  public static ResourceDetailViewModel newInstance(Context context, NoteKoiApi api,
      SessionManager sessionManager, DownloadedFileDao downloadedFileDao,
      ReadingProgressDao readingProgressDao, ProtectedFileVault protectedFileVault) {
    return new ResourceDetailViewModel(context, api, sessionManager, downloadedFileDao, readingProgressDao, protectedFileVault);
  }
}
