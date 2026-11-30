package com.notekoi.core.network;

import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.Preconditions;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;
import javax.inject.Provider;
import retrofit2.Retrofit;

@ScopeMetadata("javax.inject.Singleton")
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
public final class NetworkModule_ProvideNoteKoiApiFactory implements Factory<NoteKoiApi> {
  private final Provider<Retrofit> retrofitProvider;

  public NetworkModule_ProvideNoteKoiApiFactory(Provider<Retrofit> retrofitProvider) {
    this.retrofitProvider = retrofitProvider;
  }

  @Override
  public NoteKoiApi get() {
    return provideNoteKoiApi(retrofitProvider.get());
  }

  public static NetworkModule_ProvideNoteKoiApiFactory create(Provider<Retrofit> retrofitProvider) {
    return new NetworkModule_ProvideNoteKoiApiFactory(retrofitProvider);
  }

  public static NoteKoiApi provideNoteKoiApi(Retrofit retrofit) {
    return Preconditions.checkNotNullFromProvides(NetworkModule.INSTANCE.provideNoteKoiApi(retrofit));
  }
}
