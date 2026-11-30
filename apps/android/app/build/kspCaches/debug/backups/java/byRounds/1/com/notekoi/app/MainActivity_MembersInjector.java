package com.notekoi.app;

import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.database.DownloadedFileDao;
import com.notekoi.core.network.NoteKoiApi;
import dagger.MembersInjector;
import dagger.internal.DaggerGenerated;
import dagger.internal.InjectedFieldSignature;
import dagger.internal.QualifierMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;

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
public final class MainActivity_MembersInjector implements MembersInjector<MainActivity> {
  private final Provider<SessionManager> sessionManagerProvider;

  private final Provider<NoteKoiApi> apiProvider;

  private final Provider<DownloadedFileDao> downloadedFileDaoProvider;

  public MainActivity_MembersInjector(Provider<SessionManager> sessionManagerProvider,
      Provider<NoteKoiApi> apiProvider, Provider<DownloadedFileDao> downloadedFileDaoProvider) {
    this.sessionManagerProvider = sessionManagerProvider;
    this.apiProvider = apiProvider;
    this.downloadedFileDaoProvider = downloadedFileDaoProvider;
  }

  public static MembersInjector<MainActivity> create(
      Provider<SessionManager> sessionManagerProvider, Provider<NoteKoiApi> apiProvider,
      Provider<DownloadedFileDao> downloadedFileDaoProvider) {
    return new MainActivity_MembersInjector(sessionManagerProvider, apiProvider, downloadedFileDaoProvider);
  }

  @Override
  public void injectMembers(MainActivity instance) {
    injectSessionManager(instance, sessionManagerProvider.get());
    injectApi(instance, apiProvider.get());
    injectDownloadedFileDao(instance, downloadedFileDaoProvider.get());
  }

  @InjectedFieldSignature("com.notekoi.app.MainActivity.sessionManager")
  public static void injectSessionManager(MainActivity instance, SessionManager sessionManager) {
    instance.sessionManager = sessionManager;
  }

  @InjectedFieldSignature("com.notekoi.app.MainActivity.api")
  public static void injectApi(MainActivity instance, NoteKoiApi api) {
    instance.api = api;
  }

  @InjectedFieldSignature("com.notekoi.app.MainActivity.downloadedFileDao")
  public static void injectDownloadedFileDao(MainActivity instance,
      DownloadedFileDao downloadedFileDao) {
    instance.downloadedFileDao = downloadedFileDao;
  }
}
