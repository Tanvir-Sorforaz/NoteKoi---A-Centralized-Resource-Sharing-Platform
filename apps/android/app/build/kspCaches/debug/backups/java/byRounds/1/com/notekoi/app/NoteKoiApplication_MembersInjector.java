package com.notekoi.app;

import androidx.hilt.work.HiltWorkerFactory;
import com.notekoi.core.auth.SessionManager;
import com.notekoi.core.database.ProtectedFileVault;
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
public final class NoteKoiApplication_MembersInjector implements MembersInjector<NoteKoiApplication> {
  private final Provider<HiltWorkerFactory> workerFactoryProvider;

  private final Provider<SessionManager> sessionManagerProvider;

  private final Provider<ProtectedFileVault> protectedFileVaultProvider;

  public NoteKoiApplication_MembersInjector(Provider<HiltWorkerFactory> workerFactoryProvider,
      Provider<SessionManager> sessionManagerProvider,
      Provider<ProtectedFileVault> protectedFileVaultProvider) {
    this.workerFactoryProvider = workerFactoryProvider;
    this.sessionManagerProvider = sessionManagerProvider;
    this.protectedFileVaultProvider = protectedFileVaultProvider;
  }

  public static MembersInjector<NoteKoiApplication> create(
      Provider<HiltWorkerFactory> workerFactoryProvider,
      Provider<SessionManager> sessionManagerProvider,
      Provider<ProtectedFileVault> protectedFileVaultProvider) {
    return new NoteKoiApplication_MembersInjector(workerFactoryProvider, sessionManagerProvider, protectedFileVaultProvider);
  }

  @Override
  public void injectMembers(NoteKoiApplication instance) {
    injectWorkerFactory(instance, workerFactoryProvider.get());
    injectSessionManager(instance, sessionManagerProvider.get());
    injectProtectedFileVault(instance, protectedFileVaultProvider.get());
  }

  @InjectedFieldSignature("com.notekoi.app.NoteKoiApplication.workerFactory")
  public static void injectWorkerFactory(NoteKoiApplication instance,
      HiltWorkerFactory workerFactory) {
    instance.workerFactory = workerFactory;
  }

  @InjectedFieldSignature("com.notekoi.app.NoteKoiApplication.sessionManager")
  public static void injectSessionManager(NoteKoiApplication instance,
      SessionManager sessionManager) {
    instance.sessionManager = sessionManager;
  }

  @InjectedFieldSignature("com.notekoi.app.NoteKoiApplication.protectedFileVault")
  public static void injectProtectedFileVault(NoteKoiApplication instance,
      ProtectedFileVault protectedFileVault) {
    instance.protectedFileVault = protectedFileVault;
  }
}
