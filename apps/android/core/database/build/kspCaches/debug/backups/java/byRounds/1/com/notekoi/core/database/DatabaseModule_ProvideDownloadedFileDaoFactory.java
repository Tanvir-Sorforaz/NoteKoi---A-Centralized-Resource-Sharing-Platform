package com.notekoi.core.database;

import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.Preconditions;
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
public final class DatabaseModule_ProvideDownloadedFileDaoFactory implements Factory<DownloadedFileDao> {
  private final Provider<NoteKoiDatabase> dbProvider;

  public DatabaseModule_ProvideDownloadedFileDaoFactory(Provider<NoteKoiDatabase> dbProvider) {
    this.dbProvider = dbProvider;
  }

  @Override
  public DownloadedFileDao get() {
    return provideDownloadedFileDao(dbProvider.get());
  }

  public static DatabaseModule_ProvideDownloadedFileDaoFactory create(
      Provider<NoteKoiDatabase> dbProvider) {
    return new DatabaseModule_ProvideDownloadedFileDaoFactory(dbProvider);
  }

  public static DownloadedFileDao provideDownloadedFileDao(NoteKoiDatabase db) {
    return Preconditions.checkNotNullFromProvides(DatabaseModule.INSTANCE.provideDownloadedFileDao(db));
  }
}
