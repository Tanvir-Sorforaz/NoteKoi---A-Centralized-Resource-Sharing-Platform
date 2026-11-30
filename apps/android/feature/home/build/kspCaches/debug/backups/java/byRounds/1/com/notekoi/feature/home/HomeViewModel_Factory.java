package com.notekoi.feature.home;

import android.content.Context;
import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.database.ReadingProgressDao;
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
public final class HomeViewModel_Factory implements Factory<HomeViewModel> {
  private final Provider<Context> contextProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  private final Provider<ReadingProgressDao> readingProgressDaoProvider;

  public HomeViewModel_Factory(Provider<Context> contextProvider,
      Provider<SessionManager> sessionManagerProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider) {
    this.contextProvider = contextProvider;
    this.sessionManagerProvider = sessionManagerProvider;
    this.readingProgressDaoProvider = readingProgressDaoProvider;
  }

  @Override
  public HomeViewModel get() {
    return newInstance(contextProvider.get(), sessionManagerProvider.get(), readingProgressDaoProvider.get());
  }

  public static HomeViewModel_Factory create(Provider<Context> contextProvider,
      Provider<SessionManager> sessionManagerProvider,
      Provider<ReadingProgressDao> readingProgressDaoProvider) {
    return new HomeViewModel_Factory(contextProvider, sessionManagerProvider, readingProgressDaoProvider);
  }

  public static HomeViewModel newInstance(Context context, SessionManager sessionManager,
      ReadingProgressDao readingProgressDao) {
    return new HomeViewModel(context, sessionManager, readingProgressDao);
  }
}
