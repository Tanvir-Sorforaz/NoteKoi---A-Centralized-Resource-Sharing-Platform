package com.notekoi.core.database;

import android.content.Context;
import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;

@ScopeMetadata("javax.inject.Singleton")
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
public final class ProtectedFileVault_Factory implements Factory<ProtectedFileVault> {
  private final Provider<Context> contextProvider;

  private final Provider<DownloadedFileDao> downloadedFileDaoProvider;

  private final Provider<ReadingProgressDao> readingProgressDaoProvider;

  public ProtectedFileVault_Factory(Provider<Context> contextProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider) {
    this.contextProvider = contextProvider;
    this.downloadedFileDaoProvider = downloadedFileDaoProvider;
    this.readingProgressDaoProvider = readingProgressDaoProvider;
  }

  @Override
  public ProtectedFileVault get() {
    return newInstance(contextProvider.get(), downloadedFileDaoProvider.get(), readingProgressDaoProvider.get());
  }

  public static ProtectedFileVault_Factory create(Provider<Context> contextProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider) {
    return new ProtectedFileVault_Factory(contextProvider, downloadedFileDaoProvider, readingProgressDaoProvider);
  }

  public static ProtectedFileVault newInstance(Context context, DownloadedFileDao downloadedFileDao,
      ReadingProgressDao readingProgressDao) {
    return new ProtectedFileVault(context, downloadedFileDao, readingProgressDao);
  }
}
