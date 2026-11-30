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
public final class DatabaseModule_ProvideReadingProgressDaoFactory implements Factory<ReadingProgressDao> {
  private final Provider<NoteKoiDatabase> dbProvider;

  public DatabaseModule_ProvideReadingProgressDaoFactory(Provider<NoteKoiDatabase> dbProvider) {
    this.dbProvider = dbProvider;
  }

  @Override
  public ReadingProgressDao get() {
    return provideReadingProgressDao(dbProvider.get());
  }

  public static DatabaseModule_ProvideReadingProgressDaoFactory create(
      Provider<NoteKoiDatabase> dbProvider) {
    return new DatabaseModule_ProvideReadingProgressDaoFactory(dbProvider);
  }

  public static ReadingProgressDao provideReadingProgressDao(NoteKoiDatabase db) {
    return Preconditions.checkNotNullFromProvides(DatabaseModule.INSTANCE.provideReadingProgressDao(db));
  }
}
